"""
Claude Adapter

Adapter for Anthropic Claude models.
"""

import os
from typing import Dict, Any, Optional

from ._provider_transport import provider_options
from .base_adapter import BaseAdapter
from ..models.skill_contract import SkillContract


class ClaudeAdapter(BaseAdapter):
    """
    Adapter for Anthropic Claude API
    
    Translates CVF Skill Contracts into Claude API calls.
    """
    
    def __init__(
        self,
        api_key: Optional[str] = None,
        model: str = "claude-haiku-5-5",
        actor: str = "claude_adapter",
    ):
        """
        Initialize Claude adapter
        
        Args:
            api_key: Anthropic API key (or set ANTHROPIC_API_KEY env var)
            model: Claude model to use
            actor: Actor name for audit traces
        """
        super().__init__(adapter_id=f"claude_{model}", actor=actor)
        self.api_key = (api_key if api_key is not None else os.getenv("ANTHROPIC_API_KEY", "")).strip()
        self.model = model
        self._client = None
    
    @property
    def adapter_type(self) -> str:
        return "claude"
    
    def _get_client(self):
        """Get or create Anthropic client"""
        if not self.api_key:
            raise ValueError("Claude requires api_key or ANTHROPIC_API_KEY")
        if self._client is None:
            try:
                from anthropic import Anthropic, DefaultHttpxClient
            except ModuleNotFoundError as exc:
                if exc.name != "anthropic":
                    raise
                raise ImportError(
                    "anthropic package required. Install with: pip install anthropic"
                ) from exc
            options = provider_options("anthropic", client_factory=DefaultHttpxClient)
            self._client = Anthropic(api_key=self.api_key, **options)
        return self._client
    
    def _build_prompt(self, contract: SkillContract, inputs: Dict[str, Any]) -> str:
        """Build prompt from contract and inputs"""
        prompt_parts = [
            f"# Task: {contract.description}",
            "",
            "## Constraints",
            f"- Domain: {contract.domain}",
            f"- Risk Level: {contract.risk_level.value}",
            "",
            "## Inputs",
        ]
        
        for field in contract.input_spec:
            value = inputs.get(field.name, field.default)
            prompt_parts.append(f"- {field.name}: {value}")
        
        prompt_parts.extend([
            "",
            "## Expected Outputs",
        ])
        
        for field in contract.output_spec:
            prompt_parts.append(f"- {field.name} ({field.type})")
        
        prompt_parts.extend([
            "",
            "Please provide the outputs in a structured format.",
        ])
        
        return "\n".join(prompt_parts)
    
    def _parse_response(
        self,
        response_text: str,
        contract: SkillContract,
    ) -> Dict[str, Any]:
        """Parse Claude response into structured outputs"""
        outputs = {}
        
        # Simple parsing - in production, use more robust parsing
        for field in contract.output_spec:
            # Try to find field in response
            field_name = field.name
            if field_name.lower() in response_text.lower():
                # For now, just store the response
                outputs[field_name] = response_text
            else:
                outputs[field_name] = None
        
        # If only one output field, use entire response
        if len(contract.output_spec) == 1:
            outputs[contract.output_spec[0].name] = response_text
        
        return outputs
    
    def _execute_impl(
        self,
        contract: SkillContract,
        inputs: Dict[str, Any],
    ) -> Dict[str, Any]:
        """Execute using Claude API"""
        client = self._get_client()
        
        prompt = self._build_prompt(contract, inputs)
        
        response = client.messages.create(
            model=self.model,
            max_tokens=4096,
            messages=[
                {"role": "user", "content": prompt}
            ],
        )
        
        # A message can start with non-text blocks and split the answer across blocks.
        response_text = "".join(block.text for block in response.content if block.type == "text")
        if response.stop_reason not in ("end_turn", "stop_sequence"):
            known = ("max_tokens", "refusal", "tool_use", "pause_turn", "model_context_window_exceeded")
            reason = response.stop_reason if response.stop_reason in known else "unknown"
            raise ValueError(f"Claude returned no complete text answer (stop_reason={reason})")
        if not response_text.strip():
            raise ValueError("Claude returned an empty text answer")
        
        return self._parse_response(response_text, contract)
    
    def health_check(self) -> bool:
        """Check if Claude API is accessible"""
        if not self.api_key:
            return False
        
        try:
            client = self._get_client()
            # Simple check - don't actually make API call
            return client is not None
        except Exception:
            return False
