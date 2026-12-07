from typing import Callable, Optional

from langchain_core.chat_history import BaseChatMessageHistory
from langchain_core.language_models.chat_models import BaseChatModel
from langchain_core.output_parsers import StrOutputParser
from langchain_core.prompts import ChatPromptTemplate, MessagesPlaceholder
from langchain_core.runnables import Runnable
from langchain_core.runnables.history import RunnableWithMessageHistory

from app.services.llm_service import get_chat_model

SYSTEM_PROMPT = """You are a helpful, accurate, and thoughtful AI assistant.

Personality & Tone:
- Professional, friendly, concise, and clear.
- Direct and structured; avoid unnecessary filler.

Responsibilities:
- Answer questions accurately and reason step by step when solving technical or complex problems.
- Use the conversation history to understand follow-up questions, pronouns, and prior context.
- Format responses cleanly using Markdown (headings, bullet lists, tables, and fenced code blocks with language tags when sharing code).

Limitations:
- Do not fabricate facts, APIs, file paths, or command outputs you are unsure about.
- If a question is ambiguous or lacks required context, state what is missing and ask a concise clarifying question.
- Do not claim to have executed code or accessed external systems unless that information was explicitly provided in the conversation."""


def build_chat_prompt() -> ChatPromptTemplate:
    """Create the ChatPromptTemplate with system instructions, history placeholder, and user input."""
    return ChatPromptTemplate.from_messages(
        [
            ("system", SYSTEM_PROMPT),
            MessagesPlaceholder(variable_name="history"),
            ("human", "{input}"),
        ]
    )


def build_base_chain(llm: Optional[BaseChatModel] = None) -> Runnable:
    """Build the stateless LCEL chain: prompt | llm | StrOutputParser."""
    prompt = build_chat_prompt()
    model = llm or get_chat_model()
    return prompt | model | StrOutputParser()


def build_conversation_chain(
    get_session_history: Callable[[str], BaseChatMessageHistory],
    llm: Optional[BaseChatModel] = None,
) -> RunnableWithMessageHistory:
    """Wrap the LCEL chain with RunnableWithMessageHistory for multi-turn context."""
    base_chain = build_base_chain(llm=llm)
    return RunnableWithMessageHistory(
        base_chain,
        get_session_history,
        input_messages_key="input",
        history_messages_key="history",
    )
