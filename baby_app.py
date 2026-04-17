import streamlit as st
import pandas as pd
from datetime import datetime

# Configuração da página
st.set_page_config(page_title="Diário do Bebê", page_icon="👶")

# Título Principal
st.title("👶 Baby Tracker: Evolução & Amamentação")

# --- BARRA LATERAL (Navegação) ---
menu = st.sidebar.selectbox("Ir para:", ["Registro de Leite", "Evolução do Bebê", "Guia de Cuidados"])

# --- FUNÇÃO PARA SALVAR DADOS (Simulação de Banco de Dados) ---
if 'dados_leite' not in st.session_state:
    st.session_state.dados_leite = []

# --- SEÇÃO 1: REGISTRO DE LEITE ---
if menu == "Registro de Leite":
    st.header("🍼 Registro de Alimentação")
    
    with st.form("amamentacao"):
        data = st.date_input("Data", datetime.now())
        hora = st.time_input("Horário", datetime.now())
        quantidade = st.number_input("Quantidade (ml)", min_value=0, step=10)
        tipo = st.selectbox("Tipo", ["Leite Materno", "Fórmula"])
        enviado = st.form_submit_button("Registrar")
        
        if enviado:
            st.session_state.dados_leite.append({
                "Data": data.strftime("%d/%m/%Y"),
                "Hora": hora.strftime("%H:%M"),
                "Quantidade": f"{quantidade}ml",
                "Tipo": tipo
            })
            st.success("Registrado com sucesso!")

    if st.session_state.dados_leite:
        st.subheader("Histórico Recente")
        df = pd.DataFrame(st.session_state.dados_leite)
        st.table(df.iloc[::-1]) # Mostra os mais recentes primeiro

# --- SEÇÃO 2: EVOLUÇÃO ---
elif menu == "Evolução do Bebê":
    st.header("📈 Acompanhamento de Crescimento")
    col1, col2 = st.columns(2)
    with col1:
        peso = st.number_input("Peso atual (kg)", format="%.3f")
    with col2:
        altura = st.number_input("Altura atual (cm)", format="%.1f")
    
    st.info("Dica: Compare esses valores com a curva de crescimento da OMS na caderneta de vacinação.")

# --- SEÇÃO 3: GUIA DE CUIDADOS ---
elif menu == "Guia de Cuidados":
    st.header("📚 Guia Rápido de Cuidados")
    
    with st.expander("🌡️ Febre e Saúde"):
        st.write("A temperatura normal varia entre 36°C e 37.2°C. Acima de 37.8°C é considerado febre. Mantenha o bebê hidratado e consulte o pediatra.")
        
    with st.expander("💤 Sono Seguro"):
        st.write("* Sempre coloque o bebê para dormir de costas (barriga para cima).\n* Berço vazio: sem pelúcias, protetores ou cobertores soltos.")
        
    with st.expander("🧼 Higiene"):
        st.write("Limpe o umbigo com álcool 70% após o banho e trocas de fralda até que caia. Use água morna e sabão neutro.")