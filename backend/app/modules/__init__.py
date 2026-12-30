from app.modules.live_chat.router import router as live_chat_router
from app.modules.material_management.router import router as material_management_router
from app.modules.procurement.router import router as procurement_router
from app.modules.user_access_control.router import router as user_access_control_router
from app.modules.ai_copilot.router import router as ai_copilot_router
from app.modules.integrations.router import router as integrations_router
from app.modules.pos.router import router as pos_router
from app.modules.vendor_portal.router import router as vendor_portal_router

__all__ = [
    "live_chat_router",
    "material_management_router",
    "procurement_router",
    "user_access_control_router",
    "ai_copilot_router",
    "integrations_router",
    "pos_router",
    "vendor_portal_router",
]
