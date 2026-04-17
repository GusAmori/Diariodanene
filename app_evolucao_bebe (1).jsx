import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import {
  Baby,
  Milk,
  NotebookPen,
  HeartPulse,
  CalendarDays,
  Trash2,
  Plus,
  MoonStar,
  Scale,
  Bell,
  Droplets,
  Users,
  LogIn,
  Smartphone,
  Copy,
  Check,
  LogOut,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  LineChart,
  Line,
} from 'recharts';
import { motion } from 'framer-motion';

import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  signOut,
} from 'firebase/auth';
import {
  getFirestore,
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  getDoc,
  updateDoc,
  arrayUnion,
} from 'firebase/firestore';

/**
 * COMO USAR
 * 1) Crie um projeto no Firebase.
 * 2) Ative Authentication > Google.
 * 3) Ative Firestore Database.
 * 4) Troque os dados abaixo pelos do seu projeto.
 * 5) Instale: npm install firebase
 * 6) Para PWA instalável, adicione vite-plugin-pwa no projeto (snippet no final deste arquivo).
 *
 * Fontes oficiais usadas nesta integração:
 * - Firebase recomenda Google Sign-In por redirect no mobile.
 * - Firestore usa listeners onSnapshot para sincronização em tempo real.
 * - Vite PWA gera manifest + service worker para app instalável.
 */
const firebaseConfig = {
  apiKey: 'COLE_AQUI',
  authDomain: 'COLE_AQUI',
  projectId: 'COLE_AQUI',
  storageBucket: 'COLE_AQUI',
  messagingSenderId: 'COLE_AQUI',
  appId: 'COLE_AQUI',
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const provider = new GoogleAuthProvider();
provider.setCustomParameters({ prompt: 'select_account' });

const hoje = () => new Date().toISOString().slice(0, 10);
const horaAtual = () => new Date().toTimeString().slice(0, 5);

function formatarDataHora(data, hora) {
  return `${data} às ${hora}`;
}

function somarHoras(data, hora, horas) {
  const base = new Date(`${data}T${hora}:00`);
  if (Number.isNaN(base.getTime())) return null;
  base.setHours(base.getHours() + Number(horas || 0));
  return {
    data: base.toISOString().slice(0, 10),
    hora: base.toTimeString().slice(0, 5),
  };
}

function gerarCodigoFamilia() {
  return Math.random().toString(36).slice(2, 8).toUpperCase();
}

function detectarMobile() {
  if (typeof navigator === 'undefined') return false;
  return /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
}

function ordenarPorDataHora(a, b, campoHora = 'hora') {
  return `${b.data} ${b[campoHora]}`.localeCompare(`${a.data} ${a[campoHora]}`);
}

function CardVazio({ texto }) {
  return (
    <div className="rounded-2xl border border-dashed p-6 text-center text-sm text-slate-500">
      {texto}
    </div>
  );
}

export default function AppEvolucaoBebe() {
  const [usuario, setUsuario] = useState(null);
  const [authPronto, setAuthPronto] = useState(false);
  const [carregandoLogin, setCarregandoLogin] = useState(false);

  const [familyId, setFamilyId] = useState('');
  const [familyCode, setFamilyCode] = useState('');
  const [joinCode, setJoinCode] = useState('');
  const [familyName, setFamilyName] = useState('Família do bebê');
  const [copiado, setCopiado] = useState(false);

  const [mamadas, setMamadas] = useState([]);
  const [evolucao, setEvolucao] = useState([]);
  const [fraldas, setFraldas] = useState([]);
  const [sono, setSono] = useState([]);
  const [crescimento, setCrescimento] = useState([]);
  const [lembretes, setLembretes] = useState({ ativo: true, intervaloHoras: 3 });

  const [novaMamada, setNovaMamada] = useState({
    data: hoje(),
    hora: horaAtual(),
    quantidade: '',
    tipo: 'Leite materno',
    observacoes: '',
  });
  const [novoRegistro, setNovoRegistro] = useState({
    data: hoje(),
    categoria: 'Geral',
    titulo: '',
    detalhe: '',
  });
  const [novaFralda, setNovaFralda] = useState({
    data: hoje(),
    hora: horaAtual(),
    tipo: 'Xixi',
    observacoes: '',
  });
  const [novoSono, setNovoSono] = useState({
    data: hoje(),
    inicio: horaAtual(),
    fim: horaAtual(),
    observacoes: '',
  });
  const [novoCrescimento, setNovoCrescimento] = useState({
    data: hoje(),
    peso: '',
    altura: '',
    observacoes: '',
  });

  const [installPrompt, setInstallPrompt] = useState(null);
  const [erro, setErro] = useState('');
  const unsubscribersRef = useRef([]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setUsuario(user || null);
      setAuthPronto(true);
      setErro('');
      if (!user) {
        setFamilyId('');
        setFamilyCode('');
        limparColecoesLocais();
        return;
      }

      const membroRef = doc(db, 'users', user.uid);
      const membroSnap = await getDoc(membroRef);
      if (membroSnap.exists()) {
        const data = membroSnap.data();
        if (data.familyId) {
          setFamilyId(data.familyId);
          const familySnap = await getDoc(doc(db, 'families', data.familyId));
          if (familySnap.exists()) {
            const familyData = familySnap.data();
            setFamilyCode(familyData.code || '');
            setFamilyName(familyData.name || 'Família do bebê');
            setLembretes(familyData.lembretes || { ativo: true, intervaloHoras: 3 });
          }
        }
      }
    });

    getRedirectResult(auth).catch((e) => setErro(e.message || 'Falha no login.'));
    return () => unsub();
  }, []);

  useEffect(() => {
    const handler = (e) => {
      e.preventDefault();
      setInstallPrompt(e);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  useEffect(() => {
    unsubscribersRef.current.forEach((fn) => fn && fn());
    unsubscribersRef.current = [];

    if (!familyId) return;

    const assinar = (nomeColecao, setter, campoOrdenacao = 'data') => {
      const q = query(collection(db, 'families', familyId, nomeColecao), orderBy(campoOrdenacao, 'desc'));
      const unsub = onSnapshot(q, (snapshot) => {
        setter(snapshot.docs.map((d) => ({ id: d.id, ...d.data() })));
      });
      unsubscribersRef.current.push(unsub);
    };

    assinar('mamadas', setMamadas, 'createdAt');
    assinar('evolucao', setEvolucao, 'createdAt');
    assinar('fraldas', setFraldas, 'createdAt');
    assinar('sono', setSono, 'createdAt');
    assinar('crescimento', setCrescimento, 'createdAt');

    const unsubFamily = onSnapshot(doc(db, 'families', familyId), (snap) => {
      const data = snap.data();
      if (data?.code) setFamilyCode(data.code);
      if (data?.name) setFamilyName(data.name);
      if (data?.lembretes) setLembretes(data.lembretes);
    });
    unsubscribersRef.current.push(unsubFamily);

    return () => {
      unsubscribersRef.current.forEach((fn) => fn && fn());
      unsubscribersRef.current = [];
    };
  }, [familyId]);

  function limparColecoesLocais() {
    setMamadas([]);
    setEvolucao([]);
    setFraldas([]);
    setSono([]);
    setCrescimento([]);
    setLembretes({ ativo: true, intervaloHoras: 3 });
  }

  async function entrarComGoogle() {
    setCarregandoLogin(true);
    setErro('');
    try {
      if (detectarMobile()) {
        await signInWithRedirect(auth, provider);
      } else {
        try {
          await signInWithPopup(auth, provider);
        } catch {
          await signInWithRedirect(auth, provider);
        }
      }
    } catch (e) {
      setErro(e.message || 'Não foi possível entrar com Google.');
    } finally {
      setCarregandoLogin(false);
    }
  }

  async function sair() {
    await signOut(auth);
  }

  async function criarFamilia() {
    if (!usuario) return;
    setErro('');
    try {
      const code = gerarCodigoFamilia();
      const familyRef = doc(collection(db, 'families'));
      await setDoc(familyRef, {
        name: familyName || 'Família do bebê',
        code,
        ownerUid: usuario.uid,
        createdAt: serverTimestamp(),
        lembretes: { ativo: true, intervaloHoras: 3 },
        members: [
          {
            uid: usuario.uid,
            name: usuario.displayName || 'Responsável',
            email: usuario.email || '',
          },
        ],
      });
      await setDoc(doc(db, 'users', usuario.uid), {
        familyId: familyRef.id,
        email: usuario.email || '',
        displayName: usuario.displayName || '',
        updatedAt: serverTimestamp(),
      }, { merge: true });
      setFamilyId(familyRef.id);
      setFamilyCode(code);
    } catch (e) {
      setErro(e.message || 'Não foi possível criar a família.');
    }
  }

  async function entrarNaFamilia() {
    if (!usuario || !joinCode.trim()) return;
    setErro('');
    try {
      const familiesCol = collection(db, 'families');
      const code = joinCode.trim().toUpperCase();
      const unsub = onSnapshot(familiesCol, async (snapshot) => {
        const encontrada = snapshot.docs.find((d) => d.data().code === code);
        if (!encontrada) {
          setErro('Código de família não encontrado.');
          unsub();
          return;
        }
        await updateDoc(doc(db, 'families', encontrada.id), {
          members: arrayUnion({
            uid: usuario.uid,
            name: usuario.displayName || 'Responsável',
            email: usuario.email || '',
          }),
        });
        await setDoc(doc(db, 'users', usuario.uid), {
          familyId: encontrada.id,
          email: usuario.email || '',
          displayName: usuario.displayName || '',
          updatedAt: serverTimestamp(),
        }, { merge: true });
        setFamilyId(encontrada.id);
        setFamilyCode(code);
        unsub();
      });
    } catch (e) {
      setErro(e.message || 'Não foi possível entrar na família.');
    }
  }

  async function copiarCodigo() {
    if (!familyCode) return;
    await navigator.clipboard.writeText(familyCode);
    setCopiado(true);
    setTimeout(() => setCopiado(false), 1400);
  }

  async function instalarApp() {
    if (!installPrompt) return;
    await installPrompt.prompt();
    await installPrompt.userChoice;
    setInstallPrompt(null);
  }

  async function salvarLembretes(novos) {
    setLembretes(novos);
    if (!familyId) return;
    await updateDoc(doc(db, 'families', familyId), { lembretes: novos });
  }

  async function adicionarItem(nomeColecao, payload, reset) {
    if (!familyId || !usuario) return;
    await addDoc(collection(db, 'families', familyId, nomeColecao), {
      ...payload,
      authorUid: usuario.uid,
      authorName: usuario.displayName || 'Responsável',
      createdAt: serverTimestamp(),
    });
    reset();
  }

  async function removerItem(nomeColecao, id) {
    if (!familyId) return;
    await deleteDoc(doc(db, 'families', familyId, nomeColecao, id));
  }

  const totalHoje = useMemo(() => {
    return mamadas.filter((item) => item.data === hoje()).reduce((acc, item) => acc + Number(item.quantidade || 0), 0);
  }, [mamadas]);

  const quantidadeHoje = useMemo(() => mamadas.filter((item) => item.data === hoje()).length, [mamadas]);
  const fraldasHoje = useMemo(() => fraldas.filter((item) => item.data === hoje()).length, [fraldas]);

  const sonoHojeMinutos = useMemo(() => {
    return sono
      .filter((item) => item.data === hoje())
      .reduce((acc, item) => {
        const inicio = new Date(`${item.data}T${item.inicio}:00`);
        const fim = new Date(`${item.data}T${item.fim}:00`);
        if (Number.isNaN(inicio.getTime()) || Number.isNaN(fim.getTime())) return acc;
        return acc + Math.max(0, (fim - inicio) / 60000);
      }, 0);
  }, [sono]);

  const ultimasMamadas = useMemo(() => [...mamadas].sort((a, b) => ordenarPorDataHora(a, b, 'hora')), [mamadas]);
  const ultimasFraldas = useMemo(() => [...fraldas].sort((a, b) => ordenarPorDataHora(a, b, 'hora')), [fraldas]);
  const ultimosSonos = useMemo(() => [...sono].sort((a, b) => ordenarPorDataHora(a, b, 'inicio')), [sono]);
  const ultimoCrescimento = useMemo(() => [...crescimento].sort((a, b) => b.data.localeCompare(a.data))[0], [crescimento]);

  const graficoMamadas = useMemo(() => {
    const agrupado = mamadas.reduce((acc, item) => {
      acc[item.data] = (acc[item.data] || 0) + Number(item.quantidade || 0);
      return acc;
    }, {});
    return Object.entries(agrupado).map(([data, total]) => ({ data, total })).sort((a, b) => a.data.localeCompare(b.data)).slice(-7);
  }, [mamadas]);

  const graficoPeso = useMemo(() => {
    return [...crescimento]
      .sort((a, b) => a.data.localeCompare(b.data))
      .map((item) => ({ data: item.data, peso: Number(item.peso || 0) }));
  }, [crescimento]);

  const proximaMamada = useMemo(() => {
    if (!lembretes.ativo || !ultimasMamadas[0]) return null;
    return somarHoras(ultimasMamadas[0].data, ultimasMamadas[0].hora, lembretes.intervaloHoras);
  }, [lembretes, ultimasMamadas]);

  const prontoParaUsar = authPronto && !!usuario && !!familyId;

  if (!authPronto) {
    return <div className="min-h-screen grid place-items-center text-slate-600">Carregando autenticação...</div>;
  }

  if (!usuario) {
    return (
      <div className="min-h-screen bg-slate-50 p-4 md:p-8">
        <div className="mx-auto max-w-4xl space-y-6">
          <Card className="rounded-3xl border-0 shadow-sm">
            <CardContent className="p-8 md:p-10">
              <div className="flex items-center gap-4">
                <div className="rounded-2xl bg-pink-100 p-4"><Baby className="h-8 w-8 text-pink-600" /></div>
                <div>
                  <h1 className="text-3xl font-bold tracking-tight">Diário do nenê</h1>
                  <p className="mt-2 text-slate-600">Entre com Google para sincronizar os dados com sua esposa e usar no celular.</p>
                </div>
              </div>
              <div className="mt-8 grid gap-4 md:grid-cols-3">
                <Card className="rounded-3xl"><CardContent className="p-5"><div className="flex items-center gap-2 font-medium"><LogIn className="h-4 w-4" /> Login Google</div><p className="mt-2 text-sm text-slate-600">Cada responsável usa a própria conta.</p></CardContent></Card>
                <Card className="rounded-3xl"><CardContent className="p-5"><div className="flex items-center gap-2 font-medium"><Users className="h-4 w-4" /> Família compartilhada</div><p className="mt-2 text-sm text-slate-600">Os registros aparecem em tempo real para os dois.</p></CardContent></Card>
                <Card className="rounded-3xl"><CardContent className="p-5"><div className="flex items-center gap-2 font-medium"><Smartphone className="h-4 w-4" /> Instalável no celular</div><p className="mt-2 text-sm text-slate-600">Depois de publicado, pode ser instalado como app.</p></CardContent></Card>
              </div>
              <div className="mt-8">
                <Button onClick={entrarComGoogle} className="rounded-2xl" disabled={carregandoLogin}>
                  <LogIn className="mr-2 h-4 w-4" /> {carregandoLogin ? 'Entrando...' : 'Entrar com Google'}
                </Button>
                {erro && <p className="mt-3 text-sm text-red-600">{erro}</p>}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  if (usuario && !familyId) {
    return (
      <div className="min-h-screen bg-slate-50 p-4 md:p-8">
        <div className="mx-auto max-w-5xl space-y-6">
          <Card className="rounded-3xl border-0 shadow-sm">
            <CardContent className="p-8 md:p-10">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h1 className="text-3xl font-bold tracking-tight">Bem-vindo, {usuario.displayName?.split(' ')[0] || 'responsável'}</h1>
                  <p className="mt-2 text-slate-600">Crie uma família para começar ou entre com um código compartilhado pela sua esposa.</p>
                </div>
                <Button variant="outline" className="rounded-2xl" onClick={sair}><LogOut className="mr-2 h-4 w-4" /> Sair</Button>
              </div>
            </CardContent>
          </Card>

          <div className="grid gap-4 md:grid-cols-2">
            <Card className="rounded-3xl border-0 shadow-sm">
              <CardHeader><CardTitle className="text-lg">Criar família</CardTitle></CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label>Nome da família</Label>
                  <Input value={familyName} onChange={(e) => setFamilyName(e.target.value)} placeholder="Ex: Família da Aurora" />
                </div>
                <Button className="rounded-2xl" onClick={criarFamilia}>Criar espaço compartilhado</Button>
              </CardContent>
            </Card>

            <Card className="rounded-3xl border-0 shadow-sm">
              <CardHeader><CardTitle className="text-lg">Entrar em uma família</CardTitle></CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label>Código da família</Label>
                  <Input value={joinCode} onChange={(e) => setJoinCode(e.target.value.toUpperCase())} placeholder="Ex: A1B2C3" />
                </div>
                <Button className="rounded-2xl" variant="secondary" onClick={entrarNaFamilia}>Entrar com código</Button>
                {erro && <p className="text-sm text-red-600">{erro}</p>}
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 p-4 md:p-8">
      <div className="mx-auto max-w-7xl space-y-6">
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }} className="grid gap-4 md:grid-cols-[1.35fr_0.65fr]">
          <Card className="rounded-3xl border-0 shadow-sm">
            <CardContent className="flex items-center justify-between gap-4 p-6 md:p-8">
              <div className="flex items-center gap-4">
                <div className="rounded-2xl bg-pink-100 p-4"><Baby className="h-8 w-8 text-pink-600" /></div>
                <div>
                  <h1 className="text-2xl font-bold tracking-tight md:text-3xl">Diário do nenê</h1>
                  <p className="mt-1 text-sm text-slate-600 md:text-base">Sincronizado em tempo real para a família.</p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Badge className="rounded-xl" variant="secondary"><Users className="mr-1 h-3 w-3" /> {familyName}</Badge>
                    <Badge className="rounded-xl" variant="secondary">Código: {familyCode}</Badge>
                  </div>
                </div>
              </div>
              <div className="flex flex-col items-end gap-2">
                <Button variant="outline" className="rounded-2xl" onClick={copiarCodigo}>
                  {copiado ? <Check className="mr-2 h-4 w-4" /> : <Copy className="mr-2 h-4 w-4" />} {copiado ? 'Copiado' : 'Copiar código'}
                </Button>
                <Button variant="outline" className="rounded-2xl" onClick={sair}><LogOut className="mr-2 h-4 w-4" /> Sair</Button>
              </div>
            </CardContent>
          </Card>

          <Card className="rounded-3xl border-0 shadow-sm">
            <CardContent className="p-6 space-y-3">
              <div>
                <div className="flex items-center gap-2 text-sm text-slate-500"><CalendarDays className="h-4 w-4" /> Resumo de hoje</div>
                <div className="mt-3 text-3xl font-bold">{totalHoje} ml</div>
                <div className="mt-1 text-sm text-slate-600">{quantidadeHoje} mamadas registradas</div>
              </div>
              {proximaMamada && (
                <div className="rounded-2xl bg-slate-50 p-3 text-sm text-slate-700">
                  <div className="font-medium">Próxima mamada prevista</div>
                  <div>{formatarDataHora(proximaMamada.data, proximaMamada.hora)}</div>
                </div>
              )}
              {installPrompt && (
                <Button className="w-full rounded-2xl" onClick={instalarApp}>
                  <Smartphone className="mr-2 h-4 w-4" /> Instalar no celular
                </Button>
              )}
            </CardContent>
          </Card>
        </motion.div>

        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-5">
          <Card className="rounded-3xl border-0 shadow-sm"><CardContent className="p-6"><div className="flex items-center gap-2 text-sm text-slate-500"><Milk className="h-4 w-4" /> Mamadas</div><div className="mt-2 text-2xl font-bold">{mamadas.length}</div></CardContent></Card>
          <Card className="rounded-3xl border-0 shadow-sm"><CardContent className="p-6"><div className="flex items-center gap-2 text-sm text-slate-500"><Droplets className="h-4 w-4" /> Fraldas hoje</div><div className="mt-2 text-2xl font-bold">{fraldasHoje}</div></CardContent></Card>
          <Card className="rounded-3xl border-0 shadow-sm"><CardContent className="p-6"><div className="flex items-center gap-2 text-sm text-slate-500"><MoonStar className="h-4 w-4" /> Sono hoje</div><div className="mt-2 text-2xl font-bold">{Math.round(sonoHojeMinutos)} min</div></CardContent></Card>
          <Card className="rounded-3xl border-0 shadow-sm"><CardContent className="p-6"><div className="flex items-center gap-2 text-sm text-slate-500"><Scale className="h-4 w-4" /> Último peso</div><div className="mt-2 text-2xl font-bold">{ultimoCrescimento ? `${ultimoCrescimento.peso} kg` : '--'}</div></CardContent></Card>
          <Card className="rounded-3xl border-0 shadow-sm"><CardContent className="p-6"><div className="flex items-center gap-2 text-sm text-slate-500"><NotebookPen className="h-4 w-4" /> Evolução</div><div className="mt-2 text-2xl font-bold">{evolucao.length}</div></CardContent></Card>
        </div>

        <Tabs defaultValue="mamadas" className="space-y-4">
          <TabsList className="grid w-full grid-cols-3 md:grid-cols-6 rounded-2xl bg-white p-1 shadow-sm">
            <TabsTrigger value="mamadas" className="rounded-xl">Mamadas</TabsTrigger>
            <TabsTrigger value="fraldas" className="rounded-xl">Fraldas</TabsTrigger>
            <TabsTrigger value="sono" className="rounded-xl">Sono</TabsTrigger>
            <TabsTrigger value="crescimento" className="rounded-xl">Crescimento</TabsTrigger>
            <TabsTrigger value="evolucao" className="rounded-xl">Evolução</TabsTrigger>
            <TabsTrigger value="guia" className="rounded-xl">Guia</TabsTrigger>
          </TabsList>

          <TabsContent value="mamadas" className="space-y-4">
            <div className="grid gap-4 lg:grid-cols-[0.95fr_1.05fr]">
              <Card className="rounded-3xl border-0 shadow-sm">
                <CardHeader>
                  <CardTitle className="flex items-center justify-between text-lg">
                    <span>Registrar mamada</span>
                    <Dialog>
                      <DialogTrigger asChild><Button className="rounded-2xl"><Plus className="mr-2 h-4 w-4" /> Novo registro</Button></DialogTrigger>
                      <DialogContent className="rounded-3xl sm:max-w-lg">
                        <DialogHeader><DialogTitle>Nova mamada</DialogTitle></DialogHeader>
                        <div className="grid gap-4 py-2">
                          <div className="grid gap-2 md:grid-cols-2">
                            <div className="space-y-2"><Label>Data</Label><Input type="date" value={novaMamada.data} onChange={(e) => setNovaMamada({ ...novaMamada, data: e.target.value })} /></div>
                            <div className="space-y-2"><Label>Hora</Label><Input type="time" value={novaMamada.hora} onChange={(e) => setNovaMamada({ ...novaMamada, hora: e.target.value })} /></div>
                          </div>
                          <div className="grid gap-2 md:grid-cols-2">
                            <div className="space-y-2"><Label>Quantidade (ml)</Label><Input type="number" value={novaMamada.quantidade} onChange={(e) => setNovaMamada({ ...novaMamada, quantidade: e.target.value })} /></div>
                            <div className="space-y-2"><Label>Tipo</Label><Select value={novaMamada.tipo} onValueChange={(value) => setNovaMamada({ ...novaMamada, tipo: value })}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="Leite materno">Leite materno</SelectItem><SelectItem value="Fórmula">Fórmula</SelectItem><SelectItem value="Ordenhado">Ordenhado</SelectItem><SelectItem value="Misto">Misto</SelectItem></SelectContent></Select></div>
                          </div>
                          <div className="space-y-2"><Label>Observações</Label><Textarea value={novaMamada.observacoes} onChange={(e) => setNovaMamada({ ...novaMamada, observacoes: e.target.value })} /></div>
                          <Button className="rounded-2xl" onClick={() => adicionarItem('mamadas', { ...novaMamada, quantidade: Number(novaMamada.quantidade) }, () => setNovaMamada({ data: hoje(), hora: horaAtual(), quantidade: '', tipo: 'Leite materno', observacoes: '' }))}>Salvar mamada</Button>
                        </div>
                      </DialogContent>
                    </Dialog>
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid gap-2 rounded-2xl bg-slate-50 p-4 text-sm text-slate-600">
                    <p>Os registros são sincronizados em tempo real com a família usando Firestore.</p>
                    <p>No celular, o login com Google usa redirect para funcionar melhor.</p>
                  </div>
                  <div className="h-72 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={graficoMamadas}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="data" fontSize={12} /><YAxis fontSize={12} /><Tooltip /><Bar dataKey="total" radius={[8, 8, 0, 0]} /></BarChart>
                    </ResponsiveContainer>
                  </div>
                </CardContent>
              </Card>

              <Card className="rounded-3xl border-0 shadow-sm">
                <CardHeader><CardTitle className="text-lg">Histórico de mamadas</CardTitle></CardHeader>
                <CardContent className="space-y-3">
                  {ultimasMamadas.length === 0 ? <CardVazio texto="Nenhuma mamada registrada ainda." /> : ultimasMamadas.map((item) => (
                    <motion.div key={item.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="rounded-2xl border bg-white p-4">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div><div className="flex flex-wrap items-center gap-2"><h3 className="font-semibold">{item.quantidade} ml</h3><Badge variant="secondary" className="rounded-xl">{item.tipo}</Badge></div><p className="mt-1 text-sm text-slate-600">{item.data} às {item.hora}</p>{item.observacoes && <p className="mt-2 text-sm text-slate-700">{item.observacoes}</p>}</div>
                        <Button variant="ghost" size="icon" className="rounded-xl" onClick={() => removerItem('mamadas', item.id)}><Trash2 className="h-4 w-4" /></Button>
                      </div>
                    </motion.div>
                  ))}
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          <TabsContent value="fraldas" className="space-y-4">
            <div className="grid gap-4 lg:grid-cols-[0.9fr_1.1fr]">
              <Card className="rounded-3xl border-0 shadow-sm">
                <CardHeader><CardTitle className="text-lg flex items-center gap-2"><Droplets className="h-5 w-5" /> Registrar troca de fralda</CardTitle></CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid gap-2 md:grid-cols-2"><div className="space-y-2"><Label>Data</Label><Input type="date" value={novaFralda.data} onChange={(e) => setNovaFralda({ ...novaFralda, data: e.target.value })} /></div><div className="space-y-2"><Label>Hora</Label><Input type="time" value={novaFralda.hora} onChange={(e) => setNovaFralda({ ...novaFralda, hora: e.target.value })} /></div></div>
                  <div className="space-y-2"><Label>Tipo</Label><Select value={novaFralda.tipo} onValueChange={(value) => setNovaFralda({ ...novaFralda, tipo: value })}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="Xixi">Xixi</SelectItem><SelectItem value="Cocô">Cocô</SelectItem><SelectItem value="Xixi e cocô">Xixi e cocô</SelectItem></SelectContent></Select></div>
                  <div className="space-y-2"><Label>Observações</Label><Textarea value={novaFralda.observacoes} onChange={(e) => setNovaFralda({ ...novaFralda, observacoes: e.target.value })} /></div>
                  <Button className="w-full rounded-2xl" onClick={() => adicionarItem('fraldas', novaFralda, () => setNovaFralda({ data: hoje(), hora: horaAtual(), tipo: 'Xixi', observacoes: '' }))}>Salvar troca</Button>
                </CardContent>
              </Card>
              <Card className="rounded-3xl border-0 shadow-sm">
                <CardHeader><CardTitle className="text-lg">Histórico de fraldas</CardTitle></CardHeader>
                <CardContent className="space-y-3">
                  {ultimasFraldas.length === 0 ? <CardVazio texto="Nenhuma troca registrada ainda." /> : ultimasFraldas.map((item) => (
                    <div key={item.id} className="rounded-2xl border bg-white p-4"><div className="flex items-start justify-between gap-3"><div><div className="flex items-center gap-2"><h3 className="font-semibold">{item.tipo}</h3><Badge variant="secondary" className="rounded-xl">Fralda</Badge></div><p className="mt-1 text-sm text-slate-600">{item.data} às {item.hora}</p>{item.observacoes && <p className="mt-2 text-sm text-slate-700">{item.observacoes}</p>}</div><Button variant="ghost" size="icon" className="rounded-xl" onClick={() => removerItem('fraldas', item.id)}><Trash2 className="h-4 w-4" /></Button></div></div>
                  ))}
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          <TabsContent value="sono" className="space-y-4">
            <div className="grid gap-4 lg:grid-cols-[0.9fr_1.1fr]">
              <Card className="rounded-3xl border-0 shadow-sm">
                <CardHeader><CardTitle className="text-lg flex items-center gap-2"><MoonStar className="h-5 w-5" /> Registrar sono</CardTitle></CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-2"><Label>Data</Label><Input type="date" value={novoSono.data} onChange={(e) => setNovoSono({ ...novoSono, data: e.target.value })} /></div>
                  <div className="grid gap-2 md:grid-cols-2"><div className="space-y-2"><Label>Início</Label><Input type="time" value={novoSono.inicio} onChange={(e) => setNovoSono({ ...novoSono, inicio: e.target.value })} /></div><div className="space-y-2"><Label>Fim</Label><Input type="time" value={novoSono.fim} onChange={(e) => setNovoSono({ ...novoSono, fim: e.target.value })} /></div></div>
                  <div className="space-y-2"><Label>Observações</Label><Textarea value={novoSono.observacoes} onChange={(e) => setNovoSono({ ...novoSono, observacoes: e.target.value })} /></div>
                  <Button className="w-full rounded-2xl" onClick={() => adicionarItem('sono', novoSono, () => setNovoSono({ data: hoje(), inicio: horaAtual(), fim: horaAtual(), observacoes: '' }))}>Salvar sono</Button>
                </CardContent>
              </Card>
              <Card className="rounded-3xl border-0 shadow-sm">
                <CardHeader><CardTitle className="text-lg">Histórico de sono</CardTitle></CardHeader>
                <CardContent className="space-y-3">
                  {ultimosSonos.length === 0 ? <CardVazio texto="Nenhum sono registrado ainda." /> : ultimosSonos.map((item) => (
                    <div key={item.id} className="rounded-2xl border bg-white p-4"><div className="flex items-start justify-between gap-3"><div><h3 className="font-semibold">{item.inicio} até {item.fim}</h3><p className="mt-1 text-sm text-slate-600">{item.data}</p>{item.observacoes && <p className="mt-2 text-sm text-slate-700">{item.observacoes}</p>}</div><Button variant="ghost" size="icon" className="rounded-xl" onClick={() => removerItem('sono', item.id)}><Trash2 className="h-4 w-4" /></Button></div></div>
                  ))}
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          <TabsContent value="crescimento" className="space-y-4">
            <div className="grid gap-4 lg:grid-cols-[0.9fr_1.1fr]">
              <Card className="rounded-3xl border-0 shadow-sm">
                <CardHeader><CardTitle className="text-lg flex items-center gap-2"><Scale className="h-5 w-5" /> Peso e crescimento</CardTitle></CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-2"><Label>Data</Label><Input type="date" value={novoCrescimento.data} onChange={(e) => setNovoCrescimento({ ...novoCrescimento, data: e.target.value })} /></div>
                  <div className="grid gap-2 md:grid-cols-2"><div className="space-y-2"><Label>Peso (kg)</Label><Input type="number" step="0.01" value={novoCrescimento.peso} onChange={(e) => setNovoCrescimento({ ...novoCrescimento, peso: e.target.value })} /></div><div className="space-y-2"><Label>Altura (cm)</Label><Input type="number" step="0.1" value={novoCrescimento.altura} onChange={(e) => setNovoCrescimento({ ...novoCrescimento, altura: e.target.value })} /></div></div>
                  <div className="space-y-2"><Label>Observações</Label><Textarea value={novoCrescimento.observacoes} onChange={(e) => setNovoCrescimento({ ...novoCrescimento, observacoes: e.target.value })} /></div>
                  <Button className="w-full rounded-2xl" onClick={() => adicionarItem('crescimento', { ...novoCrescimento, peso: Number(novoCrescimento.peso), altura: Number(novoCrescimento.altura || 0) }, () => setNovoCrescimento({ data: hoje(), peso: '', altura: '', observacoes: '' }))}>Salvar crescimento</Button>
                </CardContent>
              </Card>
              <Card className="rounded-3xl border-0 shadow-sm">
                <CardHeader><CardTitle className="text-lg">Evolução do peso</CardTitle></CardHeader>
                <CardContent className="space-y-4">
                  <div className="h-64 w-full"><ResponsiveContainer width="100%" height="100%"><LineChart data={graficoPeso}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="data" fontSize={12} /><YAxis fontSize={12} /><Tooltip /><Line type="monotone" dataKey="peso" strokeWidth={2} dot /></LineChart></ResponsiveContainer></div>
                  <div className="space-y-3">{[...crescimento].sort((a, b) => b.data.localeCompare(a.data)).map((item) => (<div key={item.id} className="rounded-2xl border bg-white p-4"><div className="flex items-start justify-between gap-3"><div><h3 className="font-semibold">{item.peso} kg {item.altura ? `• ${item.altura} cm` : ''}</h3><p className="mt-1 text-sm text-slate-600">{item.data}</p>{item.observacoes && <p className="mt-2 text-sm text-slate-700">{item.observacoes}</p>}</div><Button variant="ghost" size="icon" className="rounded-xl" onClick={() => removerItem('crescimento', item.id)}><Trash2 className="h-4 w-4" /></Button></div></div>))}</div>
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          <TabsContent value="evolucao" className="space-y-4">
            <div className="grid gap-4 lg:grid-cols-[0.9fr_1.1fr]">
              <Card className="rounded-3xl border-0 shadow-sm">
                <CardHeader><CardTitle className="flex items-center gap-2 text-lg"><HeartPulse className="h-5 w-5" /> Registrar evolução</CardTitle></CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-2"><Label>Data</Label><Input type="date" value={novoRegistro.data} onChange={(e) => setNovoRegistro({ ...novoRegistro, data: e.target.value })} /></div>
                  <div className="space-y-2"><Label>Categoria</Label><Select value={novoRegistro.categoria} onValueChange={(value) => setNovoRegistro({ ...novoRegistro, categoria: value })}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="Geral">Geral</SelectItem><SelectItem value="Sono">Sono</SelectItem><SelectItem value="Humor">Humor</SelectItem><SelectItem value="Saúde">Saúde</SelectItem><SelectItem value="Desenvolvimento">Desenvolvimento</SelectItem></SelectContent></Select></div>
                  <div className="space-y-2"><Label>Título</Label><Input value={novoRegistro.titulo} onChange={(e) => setNovoRegistro({ ...novoRegistro, titulo: e.target.value })} /></div>
                  <div className="space-y-2"><Label>Detalhes</Label><Textarea value={novoRegistro.detalhe} onChange={(e) => setNovoRegistro({ ...novoRegistro, detalhe: e.target.value })} /></div>
                  <Button className="w-full rounded-2xl" onClick={() => adicionarItem('evolucao', novoRegistro, () => setNovoRegistro({ data: hoje(), categoria: 'Geral', titulo: '', detalhe: '' }))}>Salvar evolução</Button>
                </CardContent>
              </Card>
              <Card className="rounded-3xl border-0 shadow-sm">
                <CardHeader><CardTitle className="text-lg">Linha do tempo</CardTitle></CardHeader>
                <CardContent className="space-y-3">
                  {evolucao.length === 0 ? <CardVazio texto="Nenhuma evolução registrada ainda." /> : [...evolucao].sort((a, b) => b.data.localeCompare(a.data)).map((item) => (
                    <motion.div key={item.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="rounded-2xl border bg-white p-4"><div className="flex items-start justify-between gap-3"><div><div className="flex flex-wrap items-center gap-2"><h3 className="font-semibold">{item.titulo}</h3><Badge className="rounded-xl" variant="secondary">{item.categoria}</Badge></div><p className="mt-1 text-sm text-slate-600">{item.data}</p><p className="mt-2 text-sm text-slate-700">{item.detalhe}</p></div><Button variant="ghost" size="icon" className="rounded-xl" onClick={() => removerItem('evolucao', item.id)}><Trash2 className="h-4 w-4" /></Button></div></motion.div>
                  ))}
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          <TabsContent value="guia" className="space-y-4">
            <div className="grid gap-4 lg:grid-cols-[0.9fr_1.1fr]">
              <Card className="rounded-3xl border-0 shadow-sm">
                <CardHeader><CardTitle className="text-lg flex items-center gap-2"><Bell className="h-5 w-5" /> Lembretes de mamada</CardTitle></CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex items-center justify-between rounded-2xl border p-4"><div><div className="font-medium">Ativar lembretes</div><div className="text-sm text-slate-600">Sincroniza a preferência para todos da família.</div></div><Switch checked={lembretes.ativo} onCheckedChange={(checked) => salvarLembretes({ ...lembretes, ativo: checked })} /></div>
                  <div className="space-y-2"><Label>Intervalo entre mamadas (horas)</Label><Input type="number" min="1" max="12" value={lembretes.intervaloHoras} onChange={(e) => salvarLembretes({ ...lembretes, intervaloHoras: Number(e.target.value || 0) })} /></div>
                  <div className="rounded-2xl bg-slate-50 p-4 text-sm text-slate-700">{proximaMamada ? <><div className="font-medium">Próximo horário estimado</div><div className="mt-1">{formatarDataHora(proximaMamada.data, proximaMamada.hora)}</div></> : <div>Registre ao menos uma mamada para calcular o próximo horário.</div>}</div>
                </CardContent>
              </Card>
              <Card className="rounded-3xl border-0 shadow-sm">
                <CardHeader><CardTitle className="text-lg">Como compartilhar e instalar</CardTitle></CardHeader>
                <CardContent className="space-y-4 text-sm text-slate-700">
                  <div className="rounded-2xl bg-slate-50 p-4 leading-6">
                    <p>1. Você cria a família e copia o código.</p>
                    <p>2. Sua esposa entra com Google e usa o mesmo código.</p>
                    <p>3. Os dados passam a sincronizar em tempo real.</p>
                  </div>
                  <div className="rounded-2xl border p-4 leading-6">
                    <p>Depois de publicar o app, o botão de instalação aparece em navegadores compatíveis.</p>
                    <p>No iPhone, também é comum instalar por “Compartilhar” → “Adicionar à Tela de Início”.</p>
                  </div>
                </CardContent>
              </Card>
            </div>
          </TabsContent>
        </Tabs>

        <Card className="rounded-3xl border-0 shadow-sm">
          <CardHeader><CardTitle className="text-lg">Arquivos extras necessários para publicar como app instalável</CardTitle></CardHeader>
          <CardContent>
            <pre className="overflow-x-auto rounded-2xl bg-slate-950 p-4 text-xs text-slate-100 whitespace-pre-wrap">{`// package.json
npm install firebase vite-plugin-pwa

// vite.config.js
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icon-192.png', 'icon-512.png'],
      manifest: {
        name: 'Diario do Nene',
        short_name: 'Nene',
        theme_color: '#ffffff',
        background_color: '#f8fafc',
        display: 'standalone',
        start_url: '/',
        icons: [
          { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icon-512.png', sizes: '512x512', type: 'image/png' }
        ]
      }
    })
  ]
})

// main.jsx
import { registerSW } from 'virtual:pwa-register'
registerSW({ immediate: true })
`}</pre>
          </CardContent>
        </Card>

        {erro && <p className="text-sm text-red-600">{erro}</p>}
      </div>
    </div>
  );
}
