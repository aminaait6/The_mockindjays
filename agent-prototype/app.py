"""Streamlit chat for the GHALLA assistant. Run: streamlit run app.py"""
import os
import tempfile

import streamlit as st

st.set_page_config(page_title="GHALLA", page_icon="🌴")
st.title("🌴 GHALLA assistant")
st.caption("AI recommends, code calculates, the laboratory confirms. Demo data only.")

role = st.sidebar.selectbox("I am a", ["supplier", "company"],
                            format_func=lambda r: {"supplier": "Farmer (waste supplier)",
                                                   "company": "Processing company"}[r])
if "agent" not in st.session_state or st.session_state.get("role") != role:
    from agent import build_agent
    st.session_state.update(role=role, agent=build_agent(role), msgs=[], history=[])

image = None
if role == "supplier":
    image = st.sidebar.file_uploader("Photo of the waste", type=["jpg", "jpeg", "png", "webp"])
    if image and image.size > 5 * 1024 * 1024:
        st.sidebar.error("Image too large (max 5 MB)")
        image = None
if role == "company":
    st.sidebar.info("Demo company id: 1 (Demo Compost Biskra)")

def ask(text: str):
    st.session_state.history.append({"role": "user", "content": text})
    with st.spinner("..."):
        result = st.session_state.agent.invoke({"messages": st.session_state.history})
    st.session_state.history = result["messages"]
    content = result["messages"][-1].content
    return content if isinstance(content, str) else "".join(p.get("text", "") for p in content)

if image and st.sidebar.button("Classify this photo"):
    path = os.path.join(tempfile.gettempdir(), image.name)
    with open(path, "wb") as f:
        f.write(image.getbuffer())
    st.session_state.msgs.append(("user", "📷 Photo uploaded"))
    st.session_state.msgs.append(("assistant", ask(f"Classify the waste photo at this path: {path}")))

for who, text in st.session_state.msgs:
    st.chat_message(who).markdown(text)

if prompt := st.chat_input("Ask GHALLA..."):
    if role == "company":
        prompt += "  (my company_id is 1)"
    st.session_state.msgs.append(("user", prompt))
    st.chat_message("user").markdown(prompt)
    reply = ask(prompt)
    st.session_state.msgs.append(("assistant", reply))
    st.chat_message("assistant").markdown(reply)
