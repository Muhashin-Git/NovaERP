from typing import Literal

from pydantic import BaseModel, Field


class ChatAttachmentSchema(BaseModel):
    id: str = Field(..., min_length=1, max_length=80)
    name: str = Field(..., min_length=1, max_length=200)
    mime_type: str = Field(default="application/octet-stream", max_length=120)
    size: int = Field(default=0, ge=0, le=5 * 1024 * 1024)
    url: str = Field(..., min_length=1, max_length=500)
    is_image: bool = False


class CreateRoomRequest(BaseModel):
    name: str = Field(..., min_length=2, max_length=120)
    description: str | None = Field(default=None, max_length=300)
    room_type: Literal["channel", "support"] = "channel"
    is_private: bool = False
    member_user_nos: list[int] = Field(default_factory=list, max_length=100)


class UpdateRoomRequest(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=120)
    description: str | None = Field(default=None, max_length=300)


class DirectRoomRequest(BaseModel):
    target_user_no: int = Field(..., gt=0)


class AddRoomMembersRequest(BaseModel):
    user_nos: list[int] = Field(..., min_length=1, max_length=50)


class CreateMessageRequest(BaseModel):
    body: str = Field(default="", max_length=4000)
    message_type: Literal["text", "file"] = "text"
    reply_to_message_no: int | None = None
    attachments: list[ChatAttachmentSchema] = Field(default_factory=list, max_length=5)
    mentions: list[int] = Field(default_factory=list, max_length=25)
    client_temp_id: str | None = Field(default=None, max_length=80)


class EditMessageRequest(BaseModel):
    body: str = Field(..., min_length=1, max_length=4000)


class ToggleReactionRequest(BaseModel):
    emoji: str = Field(..., min_length=1, max_length=16)


class MarkRoomReadRequest(BaseModel):
    last_read_message_no: int | None = None
