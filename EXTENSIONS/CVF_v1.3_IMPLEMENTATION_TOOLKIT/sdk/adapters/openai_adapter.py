"""
OpenAI GPT Adapter

Adapter for OpenAI GPT models.
"""

import os
from typing import Dict, Any, Optional

from ._provider_transport import provider_options
from .base_adapter import BaseAdapter
from ..models.skill_contract import SkillContract


class OpenAIAdapter(BaseAdapter):
    """
    Adapter for OpenAI GPT API
    
    Translates CVF Skill Contracts into OpenAI API calls.
    """
    
    def __init__(
        self,
        api_key: Optional[str] = None,
        model: str = "gpt-6.1-terra",
        actor: str = "openai_adapter",
    ):
        """
        Initialize OpenAI adapter
        
        Args:
            api_key: OpenAI API key (or set OPENAI_API_KEY env var)
            model: OpenAI model to use
            actor: Actor name for audit traces
        """
        super().__init__(adapter_id=f"openai_{model}", actor=actor)
        self.api_key = (api_key if api_key is not None else os.getenv("OPENAI_API_KEY", "")).strip()
        self.model = model
        self._client = None
    
    @property
    def adapter_type(self) -> str:
        return "openai"
    
    def _get_client(self):
        """Get or create OpenAI client"""
        if not self.api_key:
            raise ValueError("OpenAI requires api_key or OPENAI_API_KEY")
        if self._client is None:
            try:
                from openai import DefaultHttpxClient, OpenAI
            except ModuleNotFoundError as exc:
                if exc.name != "openai":
                    raise
                raise ImportError(
                    "openai package required. Install with: pip install openai"
                ) from exc
            # OpenAI supplies the matching HTTP client (httpx or httpx2).
            options = provider_options("openai", client_factory=DefaultHttpxClient)
            self._client = OpenAI(api_key=self.api_key, **options)
        return self._client
    
    def _build_messages(
        self,
        contract: SkillContract,
        inputs: Dict[str, Any],
    ) -> list:
        """Build messages from contract and inputs"""
        system_message = f"""You are executing a capability with the following constraints:
- Domain: {contract.domain}
- Risk Level: {contract.risk_level.value}
- Description: {contract.description}

You must provide outputs in the specified format."""

        user_parts = ["## Inputs"]
        for field in contract.input_spec:
            value = inputs.get(field.name, field.default)
            user_parts.append(f"- {field.name}: {value}")
        
        user_parts.extend([
            "",
            "## Expected Outputs",
        ])
        for field in contract.output_spec:
            user_parts.append(f"- {field.name} ({field.type})")
        
        user_parts.append("\nPlease provide the outputs.")
        
        return [
            {"role": "system", "content": system_message},
            {"role": "user", "content": "\n".join(user_parts)},
        ]
    
    def _parse_response(
        self,
        response_text: str,
        contract: SkillContract,
    ) -> Dict[str, Any]:
        """Parse GPT response into structured outputs"""
        outputs = {}
        
        for field in contract.output_spec:
            field_name = field.name
            if field_name.lower() in response_text.lower():
                outputs[field_name] = response_text
            else:
                outputs[field_name] = None
        
        if len(contract.output_spec) == 1:
            outputs[contract.output_spec[0].name] = response_text
        
        return outputs
    
    def _execute_impl(
        self,
        contract: SkillContract,
        inputs: Dict[str, Any],
    ) -> Dict[str, Any]:
        """Execute using OpenAI API"""
        client = self._get_client()
        
        messages = self._build_messages(contract, inputs)
        
        # Older OpenAI clients expose reasoning_effort only through extra_body.
        terra = self.model == "gpt-6.1-terra" or self.model.startswith("gpt-6.1-terra-")
        response = client.chat.completions.create(
            model=self.model,
            messages=messages,
            max_completion_tokens=4096,
            extra_body={"reasoning_effort": "none"} if terra else None,
        )
        
        if not response.choices:
            raise ValueError("OpenAI returned no choices")
        choice = response.choices[0]
        if choice.finish_reason != "stop":
            known = ("length", "content_filter", "tool_calls", "function_call")
            reason = choice.finish_reason if choice.finish_reason in known else "unknown"
            raise ValueError(f"OpenAI returned no complete text answer (finish_reason={reason})")
        if getattr(choice.message, "refusal", None):
            raise ValueError("OpenAI returned a refusal")
        response_text = getattr(choice.message, "content", None)
        if not isinstance(response_text, str) or not response_text.strip():
            raise ValueError("OpenAI returned an empty text answer")
        
        return self._parse_response(response_text, contract)
    
    def health_check(self) -> bool:
        """Check if OpenAI API is accessible"""
        if not self.api_key:
            return False
        
        try:
            client = self._get_client()
            return client is not None
        except Exception:
            return False
