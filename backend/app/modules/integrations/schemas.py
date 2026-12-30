from __future__ import annotations

from typing import Any

from pydantic import BaseModel, Field


class ConnectorUpdatePayload(BaseModel):
    is_connected: bool
    environment: str = Field(default="sandbox", pattern="^(sandbox|production)$")
    endpoint_url: str | None = None
    config: dict[str, Any] = Field(default_factory=dict)


class WebhookCreatePayload(BaseModel):
    name: str = Field(..., min_length=2, max_length=120)
    target_url: str = Field(..., min_length=8, max_length=400)
    events: list[str] = Field(
        default_factory=lambda: ["pos.sale.completed", "order.synced", "invoice.matched"]
    )
    is_enabled: bool = True


class WebhookTestPayload(BaseModel):
    event_type: str = Field(default="order.synced")
    live_http: bool = False
