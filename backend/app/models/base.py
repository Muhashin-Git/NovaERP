from sqlalchemy import Column, Integer, SmallInteger, TIMESTAMP, func, text


class StandardERPModelMixin:
    """
    Mandatory audit/company base columns for every NovaERP table
    (each table defines its own auto-generated integer primary key):
    - is_active: smallint default 1
    - created_by: integer
    - created_at: timestamp default current_timestamp
    - updated_by: integer
    - update_at: timestamp
    - company_no: smallint not null default 1
    """

    is_active = Column(SmallInteger, default=1, server_default=text("1"))
    created_by = Column(Integer, nullable=True)
    created_at = Column(TIMESTAMP, default=func.current_timestamp(), server_default=func.current_timestamp())
    updated_by = Column(Integer, nullable=True)
    update_at = Column(TIMESTAMP, nullable=True, onupdate=func.current_timestamp())
    company_no = Column(SmallInteger, nullable=False, default=1, server_default=text("1"))
