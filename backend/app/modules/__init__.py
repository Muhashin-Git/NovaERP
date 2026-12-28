from app.modules.live_chat.router import router as live_chat_router
from app.modules.material_management.router import router as material_management_router
from app.modules.procurement.router import router as procurement_router

__all__ = [
    "live_chat_router",
    "material_management_router",
    "procurement_router",
]
