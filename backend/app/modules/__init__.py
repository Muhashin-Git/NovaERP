from app.modules.material_management.router import router as material_management_router
from app.modules.procurement.router import router as procurement_router

__all__ = [
    "material_management_router",
    "procurement_router",
]
