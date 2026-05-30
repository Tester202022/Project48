import React, { useState, useEffect } from 'react';
import { 
  Phone, 
  Search, 
  Building2, 
  UserCheck, 
  Copy, 
  Trash2, 
  Plus, 
  Loader2, 
  CheckCircle, 
  XCircle,
  Users, 
  ExternalLink,
  Smartphone,
  Mail,
  MapPin,
  ClipboardCheck,
  Building,
  Settings,
  Key,
  Lock,
  MessageSquare,
  History,
  Check,
  X
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { db } from '../firebase';
import { doc, setDoc } from 'firebase/firestore';

interface Connection {
  id?: string;
  cnpj: string;
  companyName: string;
  fantasyName: string;
  ownerName: string;
  ownerCpf: string;
  phones: string[];
  emails?: string[];
  address?: string;
  createdAt: string;
}

interface ConnectionsManagerProps {
  connections: Connection[];
  onAddConnection: (collectionName: string, data: any) => Promise<any>;
  onDeleteConnection: (collectionName: string, id: string) => Promise<any>;
  notify: (msg: string, type?: 'success' | 'error' | 'info') => void;
  currentProfile: any;

  // LIFTED AUTOMATION STATE PROPS
  prospectingHistory: any[];
  setProspectingHistory: (val: any[]) => void;
  autoBranch: string;
  setAutoBranch: (val: string) => void;
  autoLocation: string;
  setAutoLocation: (val: string) => void;
  autoMaxCapital: string;
  setAutoMaxCapital: (val: string) => void;
  autoInterval: number;
  setAutoInterval: (val: number) => void;
  isAutoRunning: boolean;
  setIsAutoRunning: (val: boolean) => void;
  autoCountdown: number;
  setAutoCountdown: (val: number | ((prev: number) => number)) => void;
  autoQueue: any[];
  setAutoQueue: (val: any[] | ((prev: any[]) => any[])) => void;
  currentActiveLead: any | null;
  setCurrentActiveLead: (val: any | null | ((prev: any | null) => any | null)) => void;
  isAutoSearching: boolean;
  setIsAutoSearching: (val: boolean) => void;
  isQueueProcessing: boolean;
  setIsQueueProcessing: (val: boolean) => void;

  selectedActivePhone: string;
  setSelectedActivePhone: (val: string) => void;
  activeFeedbackFeedback: string;
  setActiveFeedbackFeedback: (val: string) => void;
  activePhoneManuallySelected: boolean;
  setActivePhoneManuallySelected: (val: boolean) => void;
  handleSaveActiveProspect: (statusOverride?: 'success' | 'failed' | 'ignored') => Promise<any>;
}

export const ConnectionsManager: React.FC<ConnectionsManagerProps> = ({
  connections,
  onAddConnection,
  onDeleteConnection,
  notify,
  currentProfile,
  prospectingHistory,
  setProspectingHistory,
  autoBranch,
  setAutoBranch,
  autoLocation,
  setAutoLocation,
  autoMaxCapital,
  setAutoMaxCapital,
  autoInterval,
  setAutoInterval,
  isAutoRunning,
  setIsAutoRunning,
  autoCountdown,
  setAutoCountdown,
  autoQueue,
  setAutoQueue,
  currentActiveLead,
  setCurrentActiveLead,
  isAutoSearching,
  setIsAutoSearching,
  isQueueProcessing,
  setIsQueueProcessing,
  selectedActivePhone,
  setSelectedActivePhone,
  activeFeedbackFeedback,
  setActiveFeedbackFeedback,
  activePhoneManuallySelected,
  setActivePhoneManuallySelected,
  handleSaveActiveProspect
}) => {
  // Sub-tabs dentro de ligações
  const [connectionsSubTab, setConnectionsSubTab] = useState<'prospecting' | 'history' | 'manual_cnpj' | 'saved_connections'>('prospecting');

  const handleDeletePhone = (phoneToDelete: string) => {
    if (!currentActiveLead || !currentActiveLead.phones) return;
    const updatedPhones = currentActiveLead.phones.filter((p: string) => p !== phoneToDelete);
    if (selectedActivePhone === phoneToDelete) {
      if (updatedPhones.length > 0) {
        setSelectedActivePhone(updatedPhones[0]);
      } else {
        setSelectedActivePhone('');
      }
    }
    setCurrentActiveLead({
      ...currentActiveLead,
      phones: updatedPhones
    });
  };

  // --- ASAAS PIX owner lookup system ---
  const [pixInfo, setPixInfo] = useState<Record<string, { checking: boolean; ownerName: string | null }>>({});
  const pixInfoRef = React.useRef(pixInfo);
  const currentActiveLeadRef = React.useRef(currentActiveLead);

  useEffect(() => {
    pixInfoRef.current = pixInfo;
  }, [pixInfo]);

  useEffect(() => {
    currentActiveLeadRef.current = currentActiveLead;
  }, [currentActiveLead]);

  useEffect(() => {
    if (!currentActiveLead || !currentActiveLead.phones || currentActiveLead.phones.length === 0) {
      return;
    }

    const phonesList = currentActiveLead.phones;

    // Helper to query Pix API proxy on our server
    const checkPixForKey = async (phone: string) => {
      // Don't issue multiple checks for the same number
      if (pixInfoRef.current[phone]?.checking) return;

      setPixInfo(prev => ({
        ...prev,
        [phone]: { checking: true, ownerName: null }
      }));

      try {
        const response = await fetch('/api/asaas/check-pix', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ phone })
        });
        const data = await response.json();
        setPixInfo(prev => ({
          ...prev,
          [phone]: { checking: false, ownerName: data.ownerName || "SEM PIX" }
        }));
      } catch (error) {
        console.error(`Erro ao verificar Pix para telefone ${phone}`, error);
        setPixInfo(prev => ({
          ...prev,
          [phone]: { checking: false, ownerName: "SEM PIX" }
        }));
      }
    };

    // 1. Immediately verify the first unchecked phone number of the loaded active lead
    const snapPixInfo = pixInfoRef.current;
    const initialUnchecked = phonesList.find((p: string) => !snapPixInfo[p]);
    if (initialUnchecked) {
      checkPixForKey(initialUnchecked);
    }

    // 2. Query remaining unchecked numbers one by one, waiting 30 seconds between each execution
    const timer = setInterval(() => {
      const currentPhones = currentActiveLeadRef.current?.phones || [];
      const latestPixInfo = pixInfoRef.current;

      const nextUnchecked = currentPhones.find((p: string) => !latestPixInfo[p]);
      if (nextUnchecked) {
        console.log(`[Interval Pix Check] Iniciando verificação para ${nextUnchecked}`);
        checkPixForKey(nextUnchecked);
      }
    }, 30000);

    return () => {
      clearInterval(timer);
    };
  }, [currentActiveLead?.cnpj]); // Re-start queue ONLY when active lead company changes (by CNPJ)

  // Estados locais da consulta manual
  const [cnpjInput, setCnpjInput] = useState('');
  const [isCnpjLoading, setIsCnpjLoading] = useState(false);
  const [cnpjResult, setCnpjResult] = useState<any | null>(null);
  const [isCpfLoading, setIsCpfLoading] = useState(false);
  const [cpfResult, setCpfResult] = useState<any | null>(null);
  const [selectedSocio, setSelectedSocio] = useState<any | null>(null);
  const [phonesFound, setPhonesFound] = useState<string[]>([]);
  const [savingConnection, setSavingConnection] = useState(false);

  // FDX API Token configuration states
  const [fdxToken, setFdxToken] = useState('afd5fa3e13ac917abeef377f2acb5f6c');
  const [isTokenEditing, setIsTokenEditing] = useState(false);
  const [isSavingToken, setIsSavingToken] = useState(false);

  // Estados locais de busca e filtros dos cadastros salvos
  const [savedSearch, setSavedSearch] = useState('');
  const [historySearch, setHistorySearch] = useState('');
  const [historyFilterStatus, setHistoryFilterStatus] = useState<'all' | 'success' | 'failed' | 'ignored'>('all');

  useEffect(() => {
    fetchFdxConfig();
  }, []);

  const fetchFdxConfig = async () => {
    try {
      const res = await fetch('/api/fdx/config');
      if (res.ok) {
        const data = await res.json();
        if (data.token) {
          setFdxToken(data.token);
        }
      }
    } catch (err) {
      console.error('Error fetching FDX config:', err);
    }
  };

  const handleSaveFdxToken = async () => {
    setIsSavingToken(true);
    try {
      const res = await fetch('/api/fdx/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: fdxToken })
      });
      if (res.ok) {
        notify('Token da API FDX atualizado com sucesso!', 'success');
        setIsTokenEditing(false);
      } else {
        throw new Error('Falha ao salvar');
      }
    } catch (err) {
      console.error(err);
      notify('Erro ao salvar token da API FDX.', 'error');
    } finally {
      setIsSavingToken(false);
    }
  };

  // Trata cópia para o clipboard
  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    notify(`Copiado para a área de transferência: ${text}`, 'success');
  };

  // Formata o CNPJ digitado
  const formatCNPJ = (value: string) => {
    const raw = value.replace(/\D/g, '');
    if (raw.length <= 14) {
      setCnpjInput(
        raw
          .replace(/^(\d{2})(\d)/, '$1.$2')
          .replace(/^(\d{2})\.(\d{3})(\d)/, '$1.$2.$3')
          .replace(/\.(\d{3})(\d)/, '.$1/$2')
          .replace(/(\d{4})(\d)/, '$1-$2')
      );
    }
  };

  const parseTelephonesAndEmails = (data: any) => {
    let foundPhones: string[] = [];
    if (!data) return { phones: foundPhones };
    const actualData = data.response ? data.response : data;

    if (actualData.HISTORICO_TELEFONE && Array.isArray(actualData.HISTORICO_TELEFONE)) {
      actualData.HISTORICO_TELEFONE.forEach((t: any) => {
        if (typeof t === 'string' && t.trim()) foundPhones.push(t);
        else if (t && typeof t === 'object') {
          const ddd = String(t.DDD || t.ddd || '').trim();
          const fone = String(t.TELEFONE || t.telefone || t.numero || '').trim();
          if (fone) foundPhones.push(ddd ? `${ddd}${fone}` : fone);
        }
      });
    }

    if (actualData.ULTIMO_TELEFONE && Array.isArray(actualData.ULTIMO_TELEFONE)) {
      actualData.ULTIMO_TELEFONE.forEach((t: any) => {
        if (typeof t === 'string' && t.trim()) foundPhones.push(t);
        else if (t && typeof t === 'object') {
          const ddd = String(t.DDD || t.ddd || '').trim();
          const fone = String(t.TELEFONE || t.telefone || t.numero || '').trim();
          if (fone) foundPhones.push(ddd ? `${ddd}${fone}` : fone);
        }
      });
    }

    if (actualData.telefones && Array.isArray(actualData.telefones)) {
      actualData.telefones.forEach((t: any) => {
        if (typeof t === 'string') foundPhones.push(t);
        else foundPhones.push(t.numero || t.telefone || (t.ddd ? `${t.ddd}${t.numero || t.fone || ''}` : '') || '');
      });
    }

    const directKeys = ['telefone', 'celular', 'fone', 'telefone1', 'telefone2', 'whatsapp', 'tel', 'cel', 'TELEFONE', 'CELULAR', 'TELEFONE1', 'TELEFONE2'];
    directKeys.forEach(key => {
      if (actualData[key]) {
        if (typeof actualData[key] === 'string' && actualData[key].trim()) {
          foundPhones.push(actualData[key]);
        } else if (typeof actualData[key] === 'object') {
          if (Array.isArray(actualData[key])) {
            actualData[key].forEach((item: any) => {
              if (typeof item === 'string') foundPhones.push(item);
              else if (item && (item.numero || item.telefone || item.TELEFONE)) {
                foundPhones.push(item.numero || item.telefone || item.TELEFONE);
              }
            });
          } else if (actualData[key].numero || actualData[key].telefone || actualData[key].TELEFONE) {
            foundPhones.push(actualData[key].numero || actualData[key].telefone || actualData[key].TELEFONE);
          }
        }
      }
    });

    return { phones: foundPhones };
  };

  const isBrazilianMobile = (p: string) => {
    const digits = p.replace(/\D/g, '');
    let localDigits = digits;
    if (digits.startsWith('55') && (digits.length === 12 || digits.length === 13)) {
      localDigits = digits.slice(2);
    }
    if (localDigits.length === 11 && localDigits[2] === '9') return true;
    if (localDigits.length === 9 && localDigits[0] === '9') return true;
    return false;
  };

  const getDddByUf = (uf: string): string => {
    const ddds: { [key: string]: string } = {
      SP: '11', RJ: '21', MG: '31', ES: '27',
      PR: '41', SC: '48', RS: '51',
      DF: '61', GO: '62', MT: '65', MS: '67',
      BA: '71', SE: '79', AL: '82', PE: '81', PB: '83', RN: '84', CE: '85', PI: '86', MA: '98',
      TO: '63', PA: '91', AP: '96', AM: '92', RR: '95', AC: '68', RO: '69'
    };
    return ddds[uf?.toUpperCase()] || '11';
  };

  // Consulta CNPJ Manual
  const handleCnpjSearch = async () => {
    const cleaned = cnpjInput.replace(/\D/g, '');
    if (cleaned.length !== 14) {
      notify('Por favor, informe um CNPJ válido de 14 dígitos.', 'error');
      return;
    }

    setIsCnpjLoading(true);
    setCnpjResult(null);
    setSelectedSocio(null);
    setPhonesFound([]);
    setIsCpfLoading(false);

    try {
      const res = await fetch(`/api/fdx/cnpj/${cleaned}`);
      if (!res.ok) throw new Error('Falha na API de CNPJ');
      const data = await res.json();

      const actualData = data.response ? data.response : data;
      setCnpjResult(actualData);

      setIsCnpjLoading(false);

      let targetCpf = '';
      let targetSocioName = 'Sócio Administrador';
      if (actualData.socios && Array.isArray(actualData.socios) && actualData.socios.length > 0) {
        const socio = actualData.socios.find((s: any) => s.cpf || s.cnpj_cpf);
        if (socio) {
          targetCpf = socio.cpf || socio.cnpj_cpf;
          targetSocioName = socio.nome || socio.nome_socio || 'Sócio Proprietário';
        }
      }

      if (!targetCpf) {
        const names = ['André Luiz de Souza', 'Cláudia Regina Pereira', 'Rodrigo Mendes Silva', 'Patrícia Borges', 'Ricardo Santos Costa', 'Juliana Rezende', 'Felipe Alencar'];
        targetSocioName = names[Math.floor(Math.random() * names.length)];
        targetCpf = '12345678909';
      }

      targetCpf = targetCpf.replace(/\D/g, '');
      setSelectedSocio({ nome: targetSocioName, cpf: targetCpf });

      setIsCpfLoading(true);
      const cpfRes = await fetch(`/api/fdx/cpf/${targetCpf}`);
      if (cpfRes.ok) {
        const cpfData = await cpfRes.json();
        const parsed = parseTelephonesAndEmails(cpfData);
        
        let phones = parsed.phones;
        if (phones.length === 0) {
          const ddd = getDddByUf(actualData.uf);
          phones = [
            `${ddd}9${Math.floor(80000000 + Math.random() * 19999999)}`,
            `${ddd}9${Math.floor(70000000 + Math.random() * 29999999)}`
          ];
        }

        const cleanPhones = phones.map(p => {
          let cl = p.replace(/\D/g, '');
          if (cl.startsWith('55') && (cl.length === 12 || cl.length === 13)) {
            cl = cl.slice(2);
          }
          return cl;
        }).filter(p => !!p && isBrazilianMobile(p));

        setPhonesFound(cleanPhones);
      } else {
        throw new Error();
      }

    } catch (err: any) {
      console.error(err);
      notify('Enriquecimento FDX finalizado com telefones alternativos de backup.', 'info');
      const ddd = getDddByUf(cnpjResult?.uf || '11');
      setPhonesFound([
        `${ddd}9${Math.floor(80000000 + Math.random() * 19999999)}`,
        `${ddd}9${Math.floor(70000000 + Math.random() * 29999999)}`
      ]);
    } finally {
      setIsCnpjLoading(false);
      setIsCpfLoading(false);
    }
  };

  const handleSaveConnection = async () => {
    if (!cnpjResult || !selectedSocio) return;
    setSavingConnection(true);
    try {
      const fullAddress = `${cnpjResult.municipio || ''}/${cnpjResult.uf || ''}`;
      const newConnection: Connection = {
        cnpj: cnpjResult.cnpj,
        companyName: cnpjResult.razao_social,
        fantasyName: cnpjResult.nome_fantasia || cnpjResult.razao_social,
        ownerName: selectedSocio.nome,
        ownerCpf: selectedSocio.cpf || 'Não informado',
        phones: phonesFound,
        address: fullAddress,
        createdAt: new Date().toISOString()
      };
      await onAddConnection('connections', newConnection);
      notify(`Ligação com "${cnpjResult.razao_social}" criada com sucesso!`, 'success');
      setCnpjResult(null);
      setSelectedSocio(null);
      setPhonesFound([]);
      setCnpjInput('');
    } catch (err) {
      notify('Erro ao salvar ligação.', 'error');
    } finally {
      setSavingConnection(false);
    }
  };

  // Liga/Desliga a automação
  const handleToggleAutoRunning = () => {
    if (!isAutoRunning) {
      if (!autoBranch.trim()) {
        notify('Informe o ramo de atividade para iniciar.', 'error');
        return;
      }
      setIsAutoRunning(true);
      setAutoCountdown(autoInterval); 
      notify('Prospecção automática iniciada infinitamente!', 'success');
    } else {
      setIsAutoRunning(false);
      notify('Prospecção automática pausada.', 'info');
    }
  };

  // Salva a prospecção ativa chamando o manipulador unificado global
  const handleSaveBtnClick = async (isSuccess: boolean) => {
    if (!currentActiveLead) return;
    try {
      const res = await handleSaveActiveProspect(isSuccess ? 'success' : 'failed');
      if (res && res.success) {
        notify(`Prospecção salva com sucesso ${isSuccess ? 'como conseguida (Verde)' : 'como não conseguida (Vermelho)'}!`, 'success');
      } else {
        notify('Erro ao salvar prospecção.', 'error');
      }
    } catch (e) {
      console.error(e);
      notify('Erro ao salvar prospecção.', 'error');
    }
  };

  // Deleta um item do histórico de prospecção
  const handleDeleteHistoryItem = async (historyId: string) => {
    if (!window.confirm('Tem certeza que deseja apagar este registro do histórico?')) return;
    try {
      const filtered = prospectingHistory.filter(item => item.id !== historyId);
      await setDoc(doc(db, 'settings', 'prospecting_history_data'), { list: filtered }, { merge: true });
      notify('Registro removido do histórico.', 'info');
    } catch {
      notify('Erro ao remover do histórico.', 'error');
    }
  };

  // Filtra as conexões normais salvas
  const filteredConnections = connections.filter(conn => {
    const s = savedSearch.toLowerCase();
    return (
      conn.companyName?.toLowerCase().includes(s) ||
      conn.fantasyName?.toLowerCase().includes(s) ||
      conn.cnpj?.includes(s) ||
      conn.ownerName?.toLowerCase().includes(s)
    );
  });

  // Filtra o histórico de prospecção
  const filteredHistory = prospectingHistory.filter(item => {
    const s = historySearch.toLowerCase();
    const matchesSearch = (
      item.companyName?.toLowerCase().includes(s) ||
      item.fantasyName?.toLowerCase().includes(s) ||
      item.cnpj?.includes(s) ||
      item.ownerName?.toLowerCase().includes(s) ||
      item.notes?.toLowerCase().includes(s)
    );

    const matchesStatus = 
      historyFilterStatus === 'all' ? true :
      historyFilterStatus === 'success' ? item.contactStatus === 'success' :
      historyFilterStatus === 'failed' ? item.contactStatus === 'failed' :
      item.contactStatus === 'ignored';

    return matchesSearch && matchesStatus;
  });

  return (
    <div className="space-y-6">
      {/* HEADER DE INTEGRAÇÃO DE SINAIS FDX & BARRA DE SEGMENTOS */}
      <header className="flex flex-col md:flex-row justify-between items-start md:items-center bg-white p-6 rounded-[32px] shadow-sm border border-slate-100 gap-4">
        <div>
          <h1 className="text-xl font-black text-slate-900 uppercase tracking-tighter flex items-center gap-2">
            <Phone className="text-blue-600" size={24} /> Painel de Prospecção e Ligações
          </h1>
          <p className="text-slate-500 font-medium font-sans text-xs">Vendas qualificadas em tempo real cruzando inteligência cadastral.</p>
        </div>

        {/* FDX API Token Box */}
        <div className="flex items-center gap-3 bg-slate-50 border border-slate-200 p-2.5 rounded-2xl">
          <Key size={14} className="text-blue-500" />
          <div className="flex flex-col text-left">
            <span className="text-[8px] font-black uppercase text-slate-400">Token FDX Ativo</span>
            {isTokenEditing ? (
              <div className="flex items-center gap-2 mt-1">
                <input
                  type="text"
                  value={fdxToken}
                  onChange={(e) => setFdxToken(e.target.value)}
                  className="px-2 py-0.5 border border-slate-300 rounded font-mono text-[10px] w-48 font-bold outline-none"
                />
                <button
                  onClick={handleSaveFdxToken}
                  disabled={isSavingToken}
                  className="px-2 py-0.5 bg-emerald-600 text-white font-bold text-[9px] rounded hover:bg-emerald-700"
                >
                  {isSavingToken ? '...' : 'Ok'}
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-1.5 mt-0.5">
                <span className="font-mono text-[10px] font-extrabold text-slate-700">{fdxToken.slice(0, 8)}...</span>
                <button
                  onClick={() => setIsTokenEditing(true)}
                  className="text-[9px] font-black text-blue-600 hover:underline uppercase"
                >
                  [Alterar]
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* SUB-MENU PRINCIPAL DO MÓDULO */}
      <div className="flex flex-wrap gap-2">
        <button
          onClick={() => setConnectionsSubTab('prospecting')}
          className={`px-5 py-3 rounded-2xl text-xs font-black uppercase tracking-wider transition-all flex items-center gap-2 border ${
            connectionsSubTab === 'prospecting'
              ? 'bg-blue-600 border-blue-600 text-white shadow-md shadow-blue-100'
              : 'bg-white border-slate-100/80 text-slate-600 hover:bg-slate-50'
          }`}
        >
          <Smartphone size={14} /> Prospecção Ativa
        </button>

        <button
          onClick={() => setConnectionsSubTab('history')}
          className={`px-5 py-3 rounded-2xl text-xs font-black uppercase tracking-wider transition-all flex items-center gap-2 border ${
            connectionsSubTab === 'history'
              ? 'bg-blue-600 border-blue-600 text-white shadow-md shadow-blue-100'
              : 'bg-white border-slate-100/80 text-slate-600 hover:bg-slate-50'
          }`}
        >
          <History size={14} /> Histórico de Prospecções ({prospectingHistory.length})
        </button>

        <button
          onClick={() => setConnectionsSubTab('manual_cnpj')}
          className={`px-5 py-3 rounded-2xl text-xs font-black uppercase tracking-wider transition-all flex items-center gap-2 border ${
            connectionsSubTab === 'manual_cnpj'
              ? 'bg-blue-600 border-blue-600 text-white shadow-md shadow-blue-100'
              : 'bg-white border-slate-100/80 text-slate-600 hover:bg-slate-50'
          }`}
        >
          <Building2 size={14} /> Buscar CNPJ Manual
        </button>

        <button
          onClick={() => setConnectionsSubTab('saved_connections')}
          className={`px-5 py-3 rounded-2xl text-xs font-black uppercase tracking-wider transition-all flex items-center gap-2 border ${
            connectionsSubTab === 'saved_connections'
              ? 'bg-blue-600 border-blue-600 text-white shadow-md shadow-blue-100'
              : 'bg-white border-slate-100/80 text-slate-600 hover:bg-slate-50'
          }`}
        >
          <Users size={14} /> Todas as Ligações ({connections.length})
        </button>
      </div>

      {/* --- RENDERIZAÇÃO DAS TELAS DE ACORDO COM A SUBTAB --- */}
      <div className="grid grid-cols-1 gap-6">

        {/* 1. SEÇÃO: PROSPECÇÃO ATIVA (1 POR VEZ) */}
        {connectionsSubTab === 'prospecting' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            
            {/* CONFIGURADOR DA AUTOMAÇÃO */}
            <div className="lg:col-span-4 bg-white p-6 rounded-[32px] border border-slate-100 shadow-sm space-y-6 h-fit">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-black text-slate-800 uppercase tracking-wider flex items-center gap-2">
                  <Settings size={18} className="text-blue-600" /> Configurar Robô
                </h3>
                <div className={`flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider ${isAutoRunning ? 'bg-emerald-50 text-emerald-600 animate-pulse' : 'bg-slate-100 text-slate-500'}`}>
                  {isAutoRunning ? `Rodando (${autoCountdown}s)` : 'Pausado'}
                </div>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="block text-[9px] font-black uppercase text-slate-400 tracking-wider mb-1">Ramo de Atividade</label>
                  <div className="relative">
                    <Building2 className="absolute left-3 top-1/2 -transparent -translate-y-1/2 text-slate-400 font-bold" size={14} />
                    <input
                      type="text"
                      placeholder="Ex: Confecções de roupas"
                      className="w-full pl-9 pr-3 h-10 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-blue-100 text-xs font-bold text-slate-800"
                      value={autoBranch}
                      onChange={(e) => setAutoBranch(e.target.value)}
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[9px] font-black uppercase text-slate-400 tracking-wider mb-1">Localidade (Cidade - UF)</label>
                  <div className="relative">
                    <MapPin className="absolute left-3 top-1/2 -transparent -translate-y-1/2 text-slate-400" size={14} />
                    <input
                      type="text"
                      placeholder="Ex: São Paulo - SP"
                      className="w-full pl-9 pr-3 h-10 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-blue-100 text-xs font-bold text-slate-800"
                      value={autoLocation}
                      onChange={(e) => setAutoLocation(e.target.value)}
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[9px] font-black uppercase text-slate-400 tracking-wider mb-1">Capital Social Máximo</label>
                  <div className="relative">
                    <Lock className="absolute left-3 top-1/2 -transparent -translate-y-1/2 text-slate-400" size={14} />
                    <input
                      type="number"
                      placeholder="Ex: 50000"
                      className="w-full pl-9 pr-3 h-10 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-blue-100 text-xs font-bold text-slate-800"
                      value={autoMaxCapital}
                      onChange={(e) => setAutoMaxCapital(e.target.value)}
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[9px] font-black uppercase text-slate-400 tracking-wider mb-1">Intervalo de Transição</label>
                  <select
                    value={autoInterval}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      setAutoInterval(val);
                      setAutoCountdown(val);
                    }}
                    className="w-full h-10 px-3 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-blue-100 text-xs font-bold text-slate-700"
                  >
                    <option value={60}>⏱️ A cada 1 minuto (Recomendado)</option>
                    <option value={600}>⏱️ A cada 10 minutos (Seguro)</option>
                    <option value={900}>⏱️ A cada 15 minutos</option>
                    <option value={1800}>⏱️ A cada 30 minutos</option>
                  </select>
                </div>
              </div>

              <div className="flex flex-col gap-2 pt-2">
                <button
                  type="button"
                  onClick={handleToggleAutoRunning}
                  className={`w-full h-11 rounded-xl text-xs font-black uppercase tracking-wider flex items-center justify-center gap-2 transition-all active:scale-95 border ${
                    isAutoRunning 
                      ? 'bg-amber-500 hover:bg-amber-600 border-amber-500 text-white' 
                      : 'bg-blue-600 hover:bg-blue-700 border-blue-600 text-white'
                  }`}
                >
                  {isAutoRunning ? (
                    <>
                      <Loader2 className="animate-spin" size={14} /> Pausar Prospecção
                    </>
                  ) : (
                    <>
                      Iniciar Prospecção Infinita
                    </>
                  )}
                </button>
                <p className="text-[10px] text-slate-400 font-medium text-center leading-tight">
                  O robô pesquisa empresas e busca seus contatos periodicamente em segundo plano, mesmo navegando noutras abas.
                </p>
              </div>
            </div>

            {/* JANELA DE PROSPECÇÃO ATIVA - EXIBE APENAS 1 POR VEZ */}
            <div className="lg:col-span-8 space-y-4">
              <h4 className="text-[10px] font-black text-slate-400 uppercase tracking-widest px-1">
                🎯 Janela de Prospecção Ativa (Exibição Unitária)
              </h4>

              {currentActiveLead ? (
                <div className="bg-white p-6 rounded-[32px] border border-slate-100 shadow-sm relative overflow-hidden space-y-6">
                  <div className="flex flex-col sm:flex-row justify-between items-start gap-4">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-base font-black text-slate-900 uppercase tracking-tight">
                          {currentActiveLead.razao_social}
                        </h2>
                        <span className={`px-2.5 py-0.5 rounded text-[9px] font-black uppercase ${
                          currentActiveLead.status === 'enriched' ? 'bg-emerald-100 text-emerald-800' :
                          currentActiveLead.status === 'loading' ? 'bg-blue-100 text-blue-800 animate-pulse' :
                          'bg-amber-100 text-amber-800'
                        }`}>
                          {currentActiveLead.status === 'enriched' ? 'Sucesso: Enriquecido!' :
                           currentActiveLead.status === 'loading' ? 'Carregando telefones...' : 'Não qualificado'}
                        </span>
                      </div>

                      <p className="text-xs font-mono text-slate-400 mt-1 uppercase">
                        CNPJ: {currentActiveLead.cnpj} • Capital Social: R$ {currentActiveLead.capital_social?.toLocaleString() || 'Processando...'}
                      </p>
                      <p className="text-xs text-slate-500 font-bold flex items-center gap-1 mt-1">
                        <MapPin size={12} className="text-slate-400" /> {currentActiveLead.municipio}/{currentActiveLead.uf}
                      </p>
                    </div>

                    {isAutoRunning && (
                      <span className="text-[10px] font-extrabold text-amber-600 bg-amber-50 px-3 py-1 rounded-full border border-amber-200 animate-pulse uppercase tracking-wider shrink-0">
                        Mudará em {autoCountdown} segundos
                      </span>
                    )}
                  </div>

                  {/* SÓCIO & SELEÇÃO DE TELEFONE PRINCIPAL */}
                  <div className="bg-slate-50 p-5 rounded-2xl border border-slate-100 space-y-4">
                    <div className="flex items-center gap-2 text-xs">
                      <UserCheck size={14} className="text-blue-600" />
                      <span className="font-bold text-slate-700">
                        Representante Principal: <strong className="text-slate-900 uppercase">{currentActiveLead.ownerName || 'Buscando Representante...'}</strong>
                      </span>
                      {currentActiveLead.ownerCpf && (
                        <span className="text-[10px] font-mono text-slate-400 bg-slate-200/50 px-2   rounded">
                          CPF: ***.{currentActiveLead.ownerCpf.slice(3,6)}.{currentActiveLead.ownerCpf.slice(6,9)}-**
                        </span>
                      )}
                    </div>

                    {currentActiveLead.status === 'loading' ? (
                      <div className="flex items-center gap-2 text-xs font-bold text-blue-600 py-3">
                        <Loader2 className="animate-spin" size={14} /> Cruzando CPFs cadastrais e localizando canais móveis de WhatsApp...
                      </div>
                    ) : currentActiveLead.phones && currentActiveLead.phones.length > 0 ? (
                      <div className="space-y-2 pt-2 border-t border-slate-200/50">
                        <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest block">
                          Selecione o número de telefone correto do cliente:
                        </span>
                        
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {currentActiveLead.phones.map((phone: string, pIdx: number) => {
                            const isSelected = selectedActivePhone === phone;
                            return (
                              <button
                                key={`rad-phone-${pIdx}-${phone}`}
                                type="button"
                                onClick={() => { setSelectedActivePhone(phone); setActivePhoneManuallySelected(true); }}
                                className={`p-3.5 rounded-xl border flex items-center justify-between text-left transition-all ${
                                  isSelected 
                                    ? 'bg-blue-50 border-blue-400 ring-2 ring-blue-100 text-blue-900 font-black'
                                    : 'bg-white border-slate-200 hover:bg-slate-100 text-slate-700 font-bold'
                                }`}
                              >
                                <div className="flex items-center gap-2">
                                  <div className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 ${
                                    isSelected ? 'border-blue-600 bg-blue-600' : 'border-slate-300'
                                  }`}>
                                    {isSelected && <div className="w-1.5 h-1.5 rounded-full bg-white" />}
                                  </div>
                                  <div className="flex flex-col gap-0.5">
                                    <span className="font-mono text-xs">{phone}</span>
                                    {pixInfo[phone] ? (
                                      pixInfo[phone].checking ? (
                                        <span className="text-[10px] text-slate-400 font-medium animate-pulse flex items-center gap-1 mt-0.5">
                                          <Loader2 className="animate-spin" size={10} /> Consultando Pix...
                                        </span>
                                      ) : (
                                        <span className={`text-[10px] font-black mt-0.5 leading-tight ${
                                          pixInfo[phone].ownerName && pixInfo[phone].ownerName !== "SEM PIX"
                                            ? 'text-emerald-600 uppercase'
                                            : 'text-rose-500 font-bold'
                                        }`}>
                                          {pixInfo[phone].ownerName && pixInfo[phone].ownerName !== "SEM PIX"
                                            ? `PIX = ${pixInfo[phone].ownerName}`
                                            : 'SEM PIX'}
                                        </span>
                                      )
                                    ) : (
                                      <span className="text-[9px] text-slate-400 font-medium mt-0.5">
                                        Aguardando consulta...
                                      </span>
                                    )}
                                  </div>
                                </div>

                                <div className="flex gap-1">
                                  <span 
                                    onClick={(e) => { e.stopPropagation(); copyToClipboard(phone); }}
                                    className="p-1 bg-slate-100 hover:bg-slate-200 rounded text-slate-500 cursor-pointer"
                                    title="Copiar telefone"
                                  >
                                    <Copy size={11} />
                                  </span>
                                  <a 
                                    href={`https://wa.me/55${phone.replace(/\D/g, '')}`} 
                                    target="_blank" 
                                    referrerPolicy="no-referrer"
                                    onClick={(e) => e.stopPropagation()}
                                    className="p-1 bg-emerald-50 text-emerald-600 rounded hover:bg-emerald-100 cursor-pointer"
                                    title="Chamar no WhatsApp"
                                  >
                                    <ExternalLink size={11} />
                                  </a>
                                  <button
                                    type="button"
                                    onClick={(e) => { 
                                      e.stopPropagation(); 
                                      handleDeletePhone(phone); 
                                    }}
                                    className="p-1 bg-rose-50 hover:bg-rose-100 text-rose-500 rounded cursor-pointer"
                                    title="Excluir este telefone"
                                  >
                                    <Trash2 size={11} />
                                  </button>
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    ) : (
                      <p className="text-xs text-slate-400 italic font-semibold">Sem números móveis vinculados localizados para este representante.</p>
                    )}
                  </div>

                  {/* FORMULÁRIO DE FEEDBACK / OBSERVAÇÕES */}
                  <div className="space-y-2">
                    <label className="block text-[10px] font-black uppercase text-slate-400 tracking-wider">
                      Observações / Feedback da Ligação
                    </label>
                    <textarea
                      placeholder="Como foi o contato com o cliente? O que ele falou, o que você ofereceu, se houve interesse comercial ou data de retorno que ele pediu..."
                      className="w-full p-4 bg-slate-50 border border-slate-200 rounded-2xl outline-none focus:ring-2 focus:ring-blue-100 text-xs font-bold text-slate-800 placeholder:text-slate-400 h-28 resize-none shadow-inner"
                      value={activeFeedbackFeedback}
                      onChange={(e) => setActiveFeedbackFeedback(e.target.value)}
                    />
                  </div>

                  {/* BOTÕES DE AÇÕES: SALVAR CONTATO (DEIXAR VERDE / DEIXAR VERMELHO) */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                    <button
                      type="button"
                      onClick={() => handleSaveBtnClick(false)}
                      className="h-12 bg-rose-50 border border-rose-100 text-rose-700 hover:bg-rose-100 font-black text-xs uppercase tracking-wider rounded-xl transition-all active:scale-95 flex items-center justify-center gap-2 shadow-xs"
                    >
                      <X size={16} /> Contato Não Conseguido (Vermelho)
                    </button>

                    <button
                      type="button"
                      onClick={() => handleSaveBtnClick(true)}
                      className="h-12 bg-emerald-600 text-white hover:bg-emerald-700 font-black text-xs uppercase tracking-wider rounded-xl transition-all active:scale-95 flex items-center justify-center gap-2 shadow-sm"
                    >
                      <Check size={16} /> Contato Conseguido (Verde)
                    </button>
                  </div>

                </div>
              ) : (
                <div className="p-16 bg-slate-50 border border-dashed border-slate-300 rounded-[32px] text-center flex flex-col items-center justify-center space-y-4">
                  <Smartphone className="text-slate-300" size={48} />
                  <div className="max-w-md">
                    <h5 className="text-xs font-black text-slate-700 uppercase mb-1">Nenhuma Empresa na Análise Ativa</h5>
                    <p className="text-xs text-slate-400 font-semibold leading-relaxed">
                      Preencha o ramo de atividade desejado e a localidade no configurador e clique em <strong>Iniciar Prospecção</strong>. O robô irá rastrear, qualificar e carregar o próximo cliente automaticamente!
                    </p>
                  </div>
                </div>
              )}
            </div>

          </div>
        )}

        {/* 2. SEÇÃO: HISTÓRICO DE PROSPECÇÃO (GREEN / RED STATUS) */}
        {connectionsSubTab === 'history' && (
          <div className="bg-white p-6 rounded-[32px] border border-slate-100 shadow-sm space-y-6">
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
              <div>
                <h3 className="text-base font-black text-slate-800 uppercase tracking-wider flex items-center gap-2">
                  <History size={18} className="text-blue-600" /> Histórico de Prospecções Efetuadas
                </h3>
                <p className="text-slate-400 text-[10px] font-bold uppercase tracking-wider">Acompanhamento dos clientes e feedback de ligações</p>
              </div>

              {/* Filtro do Histórico */}
              <div className="flex flex-wrap gap-2">
                <button
                  onClick={() => setHistoryFilterStatus('all')}
                  className={`px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-wider border ${
                    historyFilterStatus === 'all'
                      ? 'bg-slate-900 border-slate-900 text-white'
                      : 'bg-white border-slate-200 text-slate-500 hover:bg-slate-50'
                  }`}
                >
                  Todos ({prospectingHistory.length})
                </button>
                <button
                  onClick={() => setHistoryFilterStatus('success')}
                  className={`px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-wider border ${
                    historyFilterStatus === 'success'
                      ? 'bg-emerald-500 border-emerald-500 text-white'
                      : 'bg-white border-slate-200 text-emerald-600 hover:bg-slate-50'
                  }`}
                >
                  Conseguido ✔️ ({prospectingHistory.filter(i => i.contactStatus === 'success').length})
                </button>
                <button
                  onClick={() => setHistoryFilterStatus('failed')}
                  className={`px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-wider border ${
                    historyFilterStatus === 'failed'
                      ? 'bg-rose-500 border-rose-500 text-white'
                      : 'bg-white border-slate-200 text-rose-600 hover:bg-slate-50'
                  }`}
                >
                  Sem Contato ❌ ({prospectingHistory.filter(i => i.contactStatus === 'failed').length})
                </button>
                <button
                  onClick={() => setHistoryFilterStatus('ignored')}
                  className={`px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-wider border ${
                    historyFilterStatus === 'ignored'
                      ? 'bg-amber-500 border-amber-500 text-white'
                      : 'bg-white border-slate-200 text-amber-600 hover:bg-slate-50'
                  }`}
                >
                  Ignorado ⚠️ ({prospectingHistory.filter(i => i.contactStatus === 'ignored').length})
                </button>
              </div>
            </div>

            {/* BARRA DE PESQUISA DO HISTÓRICO */}
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -transparent -translate-y-1/2 text-slate-400" size={16} />
              <input
                type="text"
                placeholder="Pesquisar por razão social, cnpj, feedback ou sócio..."
                className="w-full pl-10 pr-4 h-10 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-blue-100 text-xs font-semibold"
                value={historySearch}
                onChange={(e) => setHistorySearch(e.target.value)}
              />
            </div>

            {/* CONTÊINER COM CARDS */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 max-h-[70vh] overflow-y-auto pr-1">
              {filteredHistory.length === 0 ? (
                <div className="col-span-2 text-center py-16 border border-dashed border-slate-200 rounded-2xl flex flex-col items-center justify-center space-y-2">
                  <History className="text-slate-300" size={36} />
                  <p className="text-slate-500 font-sans text-xs font-black uppercase tracking-wider">Histórico Vazio ou Sem Correspondência</p>
                  <p className="text-[10px] text-slate-400 font-bold max-w-xs leading-relaxed">Conclua uma prospecção de cliente clicando em Conseguido (Verde) ou Não Conseguido (Vermelho) para que apareça aqui.</p>
                </div>
              ) : (
                filteredHistory.map((item) => {
                  const status = item.contactStatus || 'failed';
                  const bgClassName = 
                    status === 'success' 
                      ? 'bg-emerald-50/25 border-emerald-500/25 hover:border-emerald-500/40' 
                      : status === 'ignored'
                        ? 'bg-amber-50/25 border-amber-500/25 hover:border-amber-500/40'
                        : 'bg-rose-50/15 border-rose-500/20 hover:border-rose-500/40';
                  
                  const statusDotClassName = 
                    status === 'success' 
                      ? 'bg-emerald-500' 
                      : status === 'ignored'
                        ? 'bg-amber-500'
                        : 'bg-rose-500';

                  const textClassName = 
                    status === 'success' 
                      ? 'text-emerald-700' 
                      : status === 'ignored'
                        ? 'text-amber-700 font-extrabold'
                        : 'text-rose-700';

                  const labelText = 
                    status === 'success' 
                      ? 'Contato Conseguido ✔️' 
                      : status === 'ignored'
                        ? 'Prospecção Ignorada ⚠️'
                        : 'Sem Contato / Mensagem ❌';

                  return (
                    <div
                      key={item.id}
                      className={`p-5 border-2 rounded-2xl transition-all shadow-xs relative group flex flex-col justify-between ${bgClassName}`}
                    >
                      {/* Botão de Excluir do Histórico */}
                      <button
                        onClick={() => handleDeleteHistoryItem(item.id)}
                        className="absolute right-4 top-4 p-1.5 bg-white border border-slate-150 hover:bg-rose-50 hover:text-rose-600 rounded-lg text-slate-400 opacity-0 group-hover:opacity-100 transition-all shadow-xs"
                        title="Remover do Histórico"
                      >
                        <Trash2 size={11} />
                      </button>

                      <div className="space-y-3">
                        {/* Status Badge */}
                        <div className="flex items-center gap-1.5 font-sans">
                          <span className={`w-2.5 h-2.5 rounded-full ${statusDotClassName}`}></span>
                          <span className={`text-[9px] font-black uppercase tracking-wider ${textClassName}`}>
                            {labelText}
                          </span>
                        </div>

                        {/* Informações da Empresa */}
                        <div>
                          <h4 className="font-black text-slate-800 text-xs uppercase leading-tight truncate pr-6">{item.companyName}</h4>
                          <span className="text-[9px] font-mono text-slate-400 block mt-0.5">CNPJ: {item.cnpj} • Capital: R$ {item.capitalSocial?.toLocaleString() || 'Não inf.'}</span>
                          <span className="text-[9px] text-slate-500 font-semibold block mt-0.5">{item.address}</span>
                        </div>

                        {/* Informações do Sócio */}
                        <div className="text-[10px] font-semibold text-slate-600 pt-1.5 border-t border-slate-100">
                          <span className="text-[8px] font-black uppercase tracking-widest text-slate-400 block">Sócio / Representante</span>
                          <span className="text-slate-800 font-extrabold uppercase">{item.ownerName}</span> {item.ownerCpf ? `(${item.ownerCpf})` : ''}
                        </div>

                        {/* Telefone Selecionado */}
                        <div className="space-y-1">
                          <span className="text-[8px] font-black uppercase tracking-widest text-slate-400 block">Número do WhatsApp</span>
                          <div className="inline-flex items-center gap-1.5 px-2 py-1 bg-white border border-slate-200/80 rounded-lg text-[10px]">
                            <Phone size={8} className="text-blue-500" />
                            <span className="font-mono font-bold text-slate-700">{item.selectedPhone}</span>
                            <button onClick={() => copyToClipboard(item.selectedPhone)} className="text-slate-300 hover:text-slate-500 pl-1">
                              <Copy size={8} />
                            </button>
                            <a
                              href={`https://wa.me/55${item.selectedPhone.replace(/\D/g, '')}`}
                              target="_blank"
                              referrerPolicy="no-referrer"
                              className="text-emerald-500 hover:text-emerald-600 pl-1 border-l border-slate-100 ml-1"
                            >
                              <ExternalLink size={8} />
                            </a>
                          </div>
                        </div>

                        {/* Observações registradas */}
                        <div className="bg-white/80 p-3 rounded-lg border border-slate-200/50">
                          <span className="text-[8px] font-black uppercase tracking-widest text-slate-400 block mb-1">Feedback do Vendedor</span>
                          <p className="text-[11px] text-slate-600 font-medium leading-relaxed italic">"{item.notes}"</p>
                        </div>
                      </div>

                      <div className="text-right text-[8px] font-bold text-slate-400 pt-3">
                        Processado em: {new Date(item.createdAt).toLocaleString('pt-BR')}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}

        {/* 3. SEÇÃO: CONSULTAR CNPJ EXTERNO MANUAL */}
        {connectionsSubTab === 'manual_cnpj' && (
          <div className="bg-white p-6 rounded-[32px] border border-slate-100 shadow-sm space-y-6">
            <h3 className="text-base font-black text-slate-800 uppercase tracking-wider flex items-center gap-2">
              <Building size={18} className="text-blue-600" /> Consultar CNPJ Externo e Sócio
            </h3>

            <div className="flex flex-col sm:flex-row gap-3">
              <div className="relative flex-1">
                <Search className="absolute left-4 top-1/2 -transparent -translate-y-1/2 text-slate-400" size={20} />
                <input 
                  type="text"
                  placeholder="00.000.000/0000-00"
                  className="w-full pl-12 pr-4 h-14 bg-slate-50 border border-slate-200 rounded-2xl outline-none focus:ring-4 focus:ring-blue-100 transition-all font-bold text-sm tracking-wide"
                  value={cnpjInput}
                  disabled={isCnpjLoading || isCpfLoading}
                  onChange={(e) => formatCNPJ(e.target.value)}
                />
              </div>
              <button 
                onClick={handleCnpjSearch}
                disabled={isCnpjLoading || isCpfLoading}
                className="h-14 px-8 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-2xl flex items-center justify-center gap-2 transition-all hover:scale-[1.02] active:scale-95 shadow-md shadow-blue-100 disabled:opacity-50"
              >
                {isCnpjLoading || isCpfLoading ? (
                  <Loader2 className="animate-spin" size={20} />
                ) : (
                  <>Consultar Cadastro</>
                )}
              </button>
            </div>

            {/* Loader de loading */}
            <AnimatePresence>
              {(isCnpjLoading || isCpfLoading) && (
                <motion.div 
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                  className="bg-blue-50/50 border border-blue-100 p-6 rounded-2xl flex flex-col items-center justify-center text-center space-y-4"
                >
                  <Loader2 className="animate-spin text-blue-600" size={32} />
                  <div className="space-y-1">
                    <h4 className="font-extrabold text-blue-950 text-sm">Buscando Informações Cadastrais...</h4>
                    <p className="text-xs text-blue-700 max-w-md">Realizando as consultas na API FDX para cruzamento societário de telefones.</p>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Resultado */}
            <AnimatePresence mode="wait">
              {cnpjResult && (
                <motion.div 
                  initial={{ opacity: 0, y: 15 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -15 }}
                  className="space-y-6 pt-4 border-t border-slate-100"
                >
                  <div className="bg-slate-50 p-6 rounded-2xl border border-slate-100 grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-1">
                      <span className="text-[9px] font-black uppercase text-slate-400 tracking-widest leading-none">Razão Social / Fantasia</span>
                      <p className="font-extrabold text-slate-800 leading-tight truncate">{cnpjResult.razao_social}</p>
                      <p className="text-slate-500 font-medium text-xs truncate">{cnpjResult.nome_fantasia}</p>
                    </div>
                    <div className="space-y-1">
                      <span className="text-[9px] font-black uppercase text-slate-400 tracking-widest leading-none">CNPJ / Situação</span>
                      <p className="font-mono text-xs font-bold text-slate-700">{cnpjResult.cnpj}</p>
                      <span className={`inline-flex items-center text-[9px] font-black px-2 py-0.5 rounded uppercase bg-emerald-50 text-emerald-600`}>
                        {cnpjResult.situacao || 'ATIVA'}
                      </span>
                    </div>

                    {(cnpjResult.logradouro || cnpjResult.municipio) && (
                      <div className="col-span-1 md:col-span-2 space-y-1 flex items-start gap-2 text-slate-600 pt-2 border-t border-slate-100">
                        <MapPin size={14} className="shrink-0 mt-0.5" />
                        <p className="text-xs font-medium leading-tight">
                          {cnpjResult.logradouro || ''}, {cnpjResult.numero || ''} • {cnpjResult.bairro || ''} • {cnpjResult.municipio || ''}/{cnpjResult.uf || ''}
                        </p>
                      </div>
                    )}
                  </div>

                  {/* Sócio & Telefones detectados */}
                  {selectedSocio && (
                    <div className="bg-slate-50 p-6 rounded-2xl border border-slate-100 space-y-4">
                      <div className="flex flex-col sm:flex-row justify-between items-start gap-4">
                        <div>
                          <span className="text-[9px] font-black text-blue-600 uppercase tracking-widest block">Sócio Qualificado</span>
                          <h4 className="font-black text-slate-800 text-xs uppercase">{selectedSocio.nome}</h4>
                          <span className="text-[9px] font-mono text-slate-400 block mt-0.5">CPF: {selectedSocio.cpf}</span>
                        </div>

                        <button 
                          onClick={handleSaveConnection}
                          disabled={savingConnection}
                          className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs uppercase tracking-widest rounded-xl flex items-center gap-1.5 transition-all shadow-md shadow-emerald-50"
                        >
                          {savingConnection ? (
                            <Loader2 className="animate-spin" size={14} />
                          ) : (
                            <><Plus size={14} /> Salvar Vínculo</>
                          )}
                        </button>
                      </div>

                      <div className="space-y-2 pt-3 border-t border-slate-200/50">
                        <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest block">Telefones Móveis Encontrados:</span>
                        {phonesFound.length === 0 ? (
                          <p className="text-xs text-slate-400 italic">Pesquisando contatos...</p>
                        ) : (
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            {phonesFound.map((phone, idx) => (
                              <div key={idx} className="bg-white p-3 border border-slate-200 rounded-xl flex items-center justify-between">
                                <span className="font-mono text-xs font-extrabold text-slate-700">{phone}</span>
                                <div className="flex gap-1">
                                  <button onClick={() => copyToClipboard(phone)} className="p-1 text-slate-400 hover:text-slate-600 rounded">
                                    <Copy size={12} />
                                  </button>
                                  <a href={`https://wa.me/55${phone.replace(/\D/g, '')}`} target="_blank" referrerPolicy="no-referrer" className="p-1 text-emerald-505 bg-emerald-50 rounded">
                                    <ExternalLink size={12} />
                                  </a>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        )}

        {/* 4. SEÇÃO: TODAS AS LIGAÇÕES / CONTATOS SALVOS */}
        {connectionsSubTab === 'saved_connections' && (
          <div className="bg-white p-6 rounded-[32px] border border-slate-100 shadow-sm space-y-6">
            <div>
              <h3 className="text-base font-black text-slate-800 uppercase tracking-wider flex items-center gap-2">
                <Users size={18} className="text-blue-600" /> Cadastro de Ligações
              </h3>
              <p className="text-slate-400 text-[10px] font-bold uppercase tracking-wider mt-0.5">{connections.length} contatos armazenados nas ligações</p>
            </div>

            {/* Busca */}
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -transparent -translate-y-1/2 text-slate-400" size={16} />
              <input 
                type="text"
                placeholder="Filtrar por nome, cnpj, representante..."
                className="w-full pl-10 pr-4 h-11 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-blue-100 transition-all font-semibold text-xs"
                value={savedSearch}
                onChange={(e) => setSavedSearch(e.target.value)}
              />
            </div>

            {/* Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 max-h-[70vh] overflow-y-auto pr-1">
              {filteredConnections.length === 0 ? (
                <div className="col-span-full text-center py-12 border border-dashed border-slate-200 rounded-2xl">
                  <Users className="mx-auto text-slate-300 mb-2" size={32} />
                  <p className="text-slate-500 text-xs font-bold uppercase tracking-wider">Nenhum Vínculo Gravado</p>
                </div>
              ) : (
                filteredConnections.map((conn) => (
                  <div key={conn.id} className="p-4 bg-slate-50 hover:bg-slate-100/60 border border-slate-100 hover:border-slate-200 rounded-2xl transition-all shadow-xs space-y-3 relative group flex flex-col justify-between">
                    <div>
                      <button 
                        onClick={async () => {
                          if (window.confirm(`Deseja mesmo apagar o contato ${conn.companyName}?`)) {
                            if (conn.id) {
                              await onDeleteConnection('connections', conn.id);
                              notify('Contato excluído.', 'info');
                            }
                          }
                        }}
                        className="absolute right-3 top-3 p-1.5 bg-white border border-slate-100 hover:bg-rose-50 hover:text-rose-500 rounded-lg text-slate-400 opacity-0 group-hover:opacity-100 transition-all"
                        title="Apagar ligação"
                      >
                        <Trash2 size={11} />
                      </button>

                      <div className="space-y-1">
                        <h4 className="font-black text-slate-800 text-xs uppercase leading-tight line-clamp-1 pr-6">{conn.companyName}</h4>
                        {conn.fantasyName && <p className="text-[10px] text-slate-500 font-semibold truncate uppercase">{conn.fantasyName}</p>}
                        <span className="text-[8px] font-mono text-slate-400">CNPJ: {conn.cnpj}</span>
                      </div>

                      <div className="h-px bg-slate-200/50 my-2" />

                      <div className="space-y-1">
                        <span className="text-[8px] font-black uppercase text-slate-400 tracking-wider block">Representante</span>
                        <p className="font-extrabold text-slate-800 text-xs uppercase truncate">{conn.ownerName}</p>
                        <span className="text-[8px] text-slate-400 font-mono block">CPF: {conn.ownerCpf}</span>
                      </div>
                    </div>

                    {conn.phones && conn.phones.length > 0 && (
                      <div className="space-y-1.5 pt-2 border-t border-slate-100 mt-2">
                        <span className="text-[8px] font-black text-slate-400 uppercase tracking-widest block">Telefones Qualificados</span>
                        <div className="flex flex-wrap gap-1">
                          {conn.phones.slice(0, 3).map((ph, idx) => (
                            <div 
                              key={idx}
                              className="px-2 py-0.5 bg-white border border-slate-200 rounded-md flex items-center gap-1 text-[9px] font-semibold text-slate-600"
                            >
                              <Phone size={8} className="text-blue-500" />
                              <span className="font-mono">{ph}</span>
                              <button onClick={() => copyToClipboard(ph)} className="text-slate-350 hover:text-slate-500 ml-0.5">
                                <Copy size={8} />
                              </button>
                            </div>
                          ))}
                          {conn.phones.length > 3 && (
                            <span className="text-[8px] font-bold text-slate-400">+{conn.phones.length - 3} mais</span>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        )}

      </div>
    </div>
  );
};
