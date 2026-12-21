from sqlalchemy import CHAR, Column, Date, Integer, Numeric, SmallInteger, String, text

from app.core.database import Base
from app.models.base import StandardERPModelMixin


class MMUomInfo(StandardERPModelMixin, Base):
    __tablename__ = "mm_uominfo"

    uom_no = Column(Integer, primary_key=True, autoincrement=True, index=True)
    uom_code = Column(String(10), nullable=True)
    uom_name = Column(String(100), nullable=True)
    description = Column(String(500), nullable=True)
    is_fraction = Column(CHAR(1), nullable=True, default="N", server_default=text("'N'"))


class MMItemGroup(StandardERPModelMixin, Base):
    __tablename__ = "mm_itemgroup"

    group_no = Column(Integer, primary_key=True, autoincrement=True, index=True)
    group_name = Column(String(100), nullable=True)
    description = Column(String(500), nullable=True)


class MMItemType(StandardERPModelMixin, Base):
    __tablename__ = "mm_itemtype"

    type_no = Column(Integer, primary_key=True, autoincrement=True, index=True)
    type_name = Column(String(100), nullable=True)
    description = Column(String(1000), nullable=True)


class MMReturnType(StandardERPModelMixin, Base):
    __tablename__ = "mm_returntype"

    rettype_no = Column(Integer, primary_key=True, autoincrement=True, index=True)
    rettype_name = Column(String(20), nullable=True)
    description = Column(String(500), nullable=True)


class HRDeptInfo(StandardERPModelMixin, Base):
    __tablename__ = "hr_deptinfo"

    dept_no = Column(Integer, primary_key=True, autoincrement=True, index=True)
    ud_dept_no = Column(String(24), nullable=True)
    dept_name = Column(String(150), nullable=False)
    parent_dept_no = Column(Integer, nullable=True)
    effective_date = Column(Date, nullable=True)
    dept_type = Column(String(20), nullable=True)
    dept_location = Column(String(200), nullable=True)
    dept_manager = Column(String(75), nullable=True)
    dept_phone_no = Column(String(20), nullable=True)
    allow_issue = Column(SmallInteger, nullable=True, default=1, server_default=text("1"))
    allow_receive = Column(SmallInteger, nullable=True, default=1, server_default=text("1"))
    allow_pr = Column(SmallInteger, nullable=True, default=1, server_default=text("1"))
    allow_po = Column(SmallInteger, nullable=True, default=1, server_default=text("1"))
    allow_gr = Column(SmallInteger, nullable=True, default=1, server_default=text("1"))
    description = Column(String(500), nullable=True)


class HREmpWorkingDept(StandardERPModelMixin, Base):
    __tablename__ = "hr_empworkingdept"

    workindept_no = Column(Integer, primary_key=True, autoincrement=True, index=True)
    emp_no = Column(Integer, nullable=False, index=True)
    dept_no = Column(Integer, nullable=False, index=True)


class MMItemInfo(StandardERPModelMixin, Base):
    __tablename__ = "mm_iteminfo"

    item_no = Column(Integer, primary_key=True, autoincrement=True, index=True)
    ud_item_no = Column(String(30), nullable=False)
    item_name = Column(String(200), nullable=True)
    description = Column(String(1000), nullable=True)
    parent_item_no = Column(Integer, nullable=True)
    reorder_level = Column(Integer, nullable=True)
    is_expireable = Column(SmallInteger, nullable=True, default=1, server_default=text("1"))
    is_batch_required = Column(SmallInteger, nullable=True, default=1, server_default=text("1"))
    identify_type = Column(String(1), nullable=True, default="G", server_default=text("'G'"))
    uom_no = Column(Integer, nullable=True)
    method_no = Column(Integer, nullable=True)
    generic_no = Column(Integer, nullable=True)
    product_type_no = Column(Integer, nullable=True)
    is_replaceable = Column(SmallInteger, nullable=True, default=1, server_default=text("1"))
    group_no = Column(Integer, nullable=True)
    manufacturer_no = Column(Integer, nullable=True)
    is_item = Column(Integer, nullable=True, default=1)
    item_type_no = Column(Integer, nullable=True)
    price = Column(Numeric(12, 2), nullable=True)
    mrp = Column(Numeric(12, 2), nullable=True)
