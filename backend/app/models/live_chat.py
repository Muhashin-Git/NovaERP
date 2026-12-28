from sqlalchemy import (
    Column,
    ForeignKey,
    Integer,
    SmallInteger,
    String,
    Text,
    TIMESTAMP,
    UniqueConstraint,
    func,
    text,
)
from sqlalchemy.orm import relationship

from app.core.database import Base
from app.models.base import StandardERPModelMixin


class ChatRoom(StandardERPModelMixin, Base):
    __tablename__ = "chat_rooms"
    __table_args__ = (
        UniqueConstraint("company_no", "room_key", name="uq_chat_room_company_key"),
    )

    room_no = Column(Integer, primary_key=True, autoincrement=True, index=True)
    room_key = Column(String(80), nullable=False, index=True)
    name = Column(String(120), nullable=False)
    description = Column(String(300), nullable=True)
    topic = Column(String(240), nullable=True)
    room_type = Column(String(20), nullable=False, default="channel", server_default=text("'channel'"))
    is_private = Column(SmallInteger, nullable=False, default=0, server_default=text("0"))
    last_message_at = Column(TIMESTAMP, nullable=True, index=True)

    members = relationship("ChatRoomMember", back_populates="room", cascade="all, delete-orphan")
    messages = relationship("ChatMessage", back_populates="room", cascade="all, delete-orphan")


class ChatRoomMember(StandardERPModelMixin, Base):
    __tablename__ = "chat_room_members"
    __table_args__ = (
        UniqueConstraint("room_no", "user_no", name="uq_chat_room_member_user"),
    )

    member_no = Column(Integer, primary_key=True, autoincrement=True, index=True)
    room_no = Column(Integer, ForeignKey("chat_rooms.room_no", ondelete="CASCADE"), nullable=False, index=True)
    user_no = Column(Integer, ForeignKey("app_users.user_no", ondelete="CASCADE"), nullable=False, index=True)
    member_role = Column(String(20), nullable=False, default="member", server_default=text("'member'"))
    last_read_message_no = Column(Integer, nullable=True)
    is_muted = Column(SmallInteger, nullable=False, default=0, server_default=text("0"))
    joined_at = Column(TIMESTAMP, default=func.current_timestamp(), server_default=func.current_timestamp())

    room = relationship("ChatRoom", back_populates="members")
    user = relationship("User")


class ChatMessage(StandardERPModelMixin, Base):
    __tablename__ = "chat_messages"

    message_no = Column(Integer, primary_key=True, autoincrement=True, index=True)
    room_no = Column(Integer, ForeignKey("chat_rooms.room_no", ondelete="CASCADE"), nullable=False, index=True)
    sender_user_no = Column(Integer, ForeignKey("app_users.user_no", ondelete="CASCADE"), nullable=False, index=True)
    body = Column(Text, nullable=False)
    message_type = Column(String(24), nullable=False, default="text", server_default=text("'text'"))
    reply_to_message_no = Column(
        Integer, ForeignKey("chat_messages.message_no", ondelete="SET NULL"), nullable=True, index=True
    )
    is_pinned = Column(SmallInteger, nullable=False, default=0, server_default=text("0"))
    is_edited = Column(SmallInteger, nullable=False, default=0, server_default=text("0"))
    edited_at = Column(TIMESTAMP, nullable=True)
    is_deleted = Column(SmallInteger, nullable=False, default=0, server_default=text("0"))
    attachments_json = Column(Text, nullable=True)
    reactions_json = Column(Text, nullable=True)
    mentions_json = Column(Text, nullable=True)
    metadata_json = Column(Text, nullable=True)

    room = relationship("ChatRoom", back_populates="messages")
    sender = relationship("User")
    reply_to = relationship("ChatMessage", remote_side=[message_no], uselist=False)
