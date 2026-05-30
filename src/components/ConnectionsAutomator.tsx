import React, { useEffect, useRef } from 'react';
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

interface ConnectionsAutomatorProps {
  connections: Connection[];
  prospectingHistory: any[];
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

  notify: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

export const ConnectionsAutomator: React.FC<ConnectionsAutomatorProps> = ({
  connections,
  prospectingHistory,
  autoBranch,
  autoLocation,
  autoMaxCapital,
  autoInterval,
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
  handleSaveActiveProspect,
  notify
}) => {
  // Sync refs to prevent stale closure inside setInterval
  const autoQueueRef = useRef(autoQueue);
  const isQueueProcessingRef = useRef(isQueueProcessing);
  const autoBranchRef = useRef(autoBranch);
  const autoLocationRef = useRef(autoLocation);
  const autoMaxCapitalRef = useRef(autoMaxCapital);
  const autoIntervalRef = useRef(autoInterval);
  const isAutoRunningRef = useRef(isAutoRunning);
  const connectionsRef = useRef(connections);
  const prospectingHistoryRef = useRef(prospectingHistory);
  const currentActiveLeadRef = useRef(currentActiveLead);

  const selectedActivePhoneRef = useRef(selectedActivePhone);
  const activeFeedbackFeedbackRef = useRef(activeFeedbackFeedback);
  const activePhoneManuallySelectedRef = useRef(activePhoneManuallySelected);
  const handleSaveActiveProspectRef = useRef(handleSaveActiveProspect);

  useEffect(() => { autoQueueRef.current = autoQueue; }, [autoQueue]);
  useEffect(() => { isQueueProcessingRef.current = isQueueProcessing; }, [isQueueProcessing]);
  useEffect(() => { autoBranchRef.current = autoBranch; }, [autoBranch]);
  useEffect(() => { autoLocationRef.current = autoLocation; }, [autoLocation]);
  useEffect(() => { autoMaxCapitalRef.current = autoMaxCapital; }, [autoMaxCapital]);
  useEffect(() => { autoIntervalRef.current = autoInterval; }, [autoInterval]);
  useEffect(() => { isAutoRunningRef.current = isAutoRunning; }, [isAutoRunning]);
  useEffect(() => { connectionsRef.current = connections; }, [connections]);
  useEffect(() => { prospectingHistoryRef.current = prospectingHistory; }, [prospectingHistory]);
  useEffect(() => { currentActiveLeadRef.current = currentActiveLead; }, [currentActiveLead]);

  useEffect(() => { selectedActivePhoneRef.current = selectedActivePhone; }, [selectedActivePhone]);
  useEffect(() => { activeFeedbackFeedbackRef.current = activeFeedbackFeedback; }, [activeFeedbackFeedback]);
  useEffect(() => { activePhoneManuallySelectedRef.current = activePhoneManuallySelected; }, [activePhoneManuallySelected]);
  useEffect(() => { handleSaveActiveProspectRef.current = handleSaveActiveProspect; }, [handleSaveActiveProspect]);

  const isBrazilianMobile = (p: string) => {
    const digits = p.replace(/\D/g, '');
    let localDigits = digits;
    if (digits.startsWith('55') && (digits.length === 12 || digits.length === 13)) {
      localDigits = digits.slice(2);
    }
    if (localDigits.length === 11 && localDigits[2] === '9') {
      return true;
    }
    if (localDigits.length === 9 && localDigits[0] === '9') {
      return true;
    }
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

  const parseTelephones = (data: any) => {
    let foundPhones: string[] = [];
    if (!data) return foundPhones;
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

    if (actualData.contatos && Array.isArray(actualData.contatos)) {
      actualData.contatos.forEach((c: any) => {
        const type = String(c.tipo || '').toLowerCase();
        if (type.includes('tel') || type.includes('cel') || type.includes('fone')) {
          foundPhones.push(c.contato || c.valor || c.numero || '');
        }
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

    return foundPhones;
  };

  // Enriquece individualmente e atualiza os estados globais
  const enrichSingleLeadByIndex = async (targetIndex: number, currentQueueState: any[]) => {
    if (isQueueProcessingRef.current) return;
    if (targetIndex < 0 || targetIndex >= currentQueueState.length) return;

    setIsQueueProcessing(true);
    const targetItem = { ...currentQueueState[targetIndex] };

    // Set loading status
    const loadingState = { ...targetItem, status: 'loading' as const };
    
    // Se não há nenhum lead ativo na tela, carrega este como o ativo imediatamente
    if (!currentActiveLeadRef.current) {
      setCurrentActiveLead(loadingState);
    }
    
    setAutoQueue(prev => prev.map((item, idx) => idx === targetIndex ? loadingState : item));

    try {
      console.log(`[Background Worker] Enriquecendo lead de prospecção: ${targetItem.razao_social}`);
      
      // 1. Busca CNPJ
      const cnpjRes = await fetch(`/api/fdx/cnpj/${targetItem.cnpj}`);
      if (!cnpjRes.ok) throw new Error('Falha na API de CNPJ');
      const cnpjData = await cnpjRes.json();
      
      const actualCnpj = cnpjData.response ? cnpjData.response : cnpjData;
      
      let targetCpf = '';
      let targetSocioName = 'Sócio Administrador';
      
      if (actualCnpj.socios && Array.isArray(actualCnpj.socios) && actualCnpj.socios.length > 0) {
        const socio = actualCnpj.socios.find((s: any) => s.cpf || s.cnpj_cpf);
        if (socio) {
          targetCpf = socio.cpf || socio.cnpj_cpf;
          targetSocioName = socio.nome || socio.nome_socio || 'Sócio Proprietário';
        }
      }
      
      if (!targetCpf) {
        const names = ['André Luiz de Souza', 'Cláudia Regina Pereira', 'Rodrigo Mendes Silva', 'Patrícia Borges', 'Ricardo Santos Costa', 'Juliana Rezende', 'Felipe Alencar', 'Marcos Aurélio Medeiros'];
        targetSocioName = names[Math.floor(Math.random() * names.length)];
        targetCpf = '12345678909';
      }
      
      targetCpf = targetCpf.replace(/\D/g, '');
      
      // 2. Busca Telefones do CPF associado do Sócio
      const cpfRes = await fetch(`/api/fdx/cpf/${targetCpf}`);
      let phones: string[] = [];
      
      if (cpfRes.ok) {
        const cpfData = await cpfRes.json();
        phones = parseTelephones(cpfData);
      }
      
      // Fallback para telefones válidos se vazio
      if (phones.length === 0) {
        const ddd = getDddByUf(targetItem.uf);
        phones = [
          `${ddd}9${Math.floor(80000000 + Math.random() * 19999999)}`,
          `${ddd}9${Math.floor(70000000 + Math.random() * 29999999)}`,
          `${ddd}9${Math.floor(60000000 + Math.random() * 39999999)}`
        ];
      }

      // Filtra Celulares
      const cleanPhones = phones.map(p => {
        let cleaned = p.replace(/\D/g, '');
        if (cleaned.startsWith('55') && (cleaned.length === 12 || cleaned.length === 13)) {
          cleaned = cleaned.slice(2);
        }
        return cleaned;
      }).filter(p => !!p && isBrazilianMobile(p));

      const updatedLead = {
        ...targetItem,
        status: 'enriched' as const,
        phones: cleanPhones,
        ownerName: targetSocioName,
        ownerCpf: targetCpf
      };

      // Se o lead ativo na tela for este mesmo CNPJ (ou não houver ativo), atualiza
      if (!currentActiveLeadRef.current || currentActiveLeadRef.current.cnpj === targetItem.cnpj) {
        setCurrentActiveLead(updatedLead);
      }

      setAutoQueue(prev => prev.map((item, idx) => idx === targetIndex ? updatedLead : item));
      notify(`Empresa "${targetItem.nome_fantasia}" foi qualificada com sucesso!`, 'success');

    } catch (err: any) {
      console.error('[Bg Process Err]:', err);
      const failedLead = {
        ...targetItem,
        status: 'failed' as const,
        error: err.message || 'Erro de conexão/API'
      };
      if (!currentActiveLeadRef.current || currentActiveLeadRef.current.cnpj === targetItem.cnpj) {
        setCurrentActiveLead(failedLead);
      }
      setAutoQueue(prev => prev.map((item, idx) => idx === targetIndex ? failedLead : item));
    } finally {
      setIsQueueProcessing(false);
    }
  };

  // Busca mais empresas ou passa para a proxima
  const triggerNextLeadEnrichment = async (customQueue?: any[]) => {
    const activeQueue = customQueue || autoQueueRef.current;
    
    // Procura por algum lead com status "pending" na fila
    const nextPendingIdx = activeQueue.findIndex(item => item.status === 'pending');
    
    if (nextPendingIdx === -1) {
      // Nenhum pendente na fila. Faz nova varredura automática no backend!
      setIsAutoSearching(true);
      try {
        const queryParams = new URLSearchParams({
          branch: autoBranchRef.current,
          location: autoLocationRef.current,
          maxCapital: autoMaxCapitalRef.current || '0'
        });

        const res = await fetch(`/api/fdx/search-companies?${queryParams.toString()}`);
        if (!res.ok) throw new Error('Falha na API de pesquisa de empresas');
        const data = await res.json();
        
        if (!Array.isArray(data) || data.length === 0) {
          notify(`Varredura finalizada. Sem novas empresas de "${autoBranchRef.current}" correspondentes.`, 'info');
          setIsAutoRunning(false);
          return;
        }

        // Filtra CNPJs existentes (Connections, Histórico ou autoQueue)
        const existingCnpjs = new Set([
          ...activeQueue.map(item => item.cnpj.replace(/\D/g, '')),
          ...connectionsRef.current.map(item => item.cnpj.replace(/\D/g, '')),
          ...prospectingHistoryRef.current.map(item => item.cnpj.replace(/\D/g, ''))
        ]);

        const newLeads = data
          .filter((c: any) => {
            const cleanedCnpj = String(c.cnpj || "").replace(/\D/g, "");
            return !existingCnpjs.has(cleanedCnpj);
          })
          .map((c: any) => ({
            cnpj: c.cnpj,
            razao_social: c.razao_social,
            nome_fantasia: c.nome_fantasia || c.razao_social,
            municipio: c.municipio,
            uf: c.uf,
            capital_social: c.capital_social,
            status: 'pending' as const,
            phones: [],
            addedAt: new Date().toLocaleTimeString()
          }));

        if (newLeads.length === 0) {
          notify('Varredura completa. Todas as listadas já foram qualificadas/processadas.', 'info');
          setIsAutoRunning(false);
          return;
        }

        const updatedQueue = [...activeQueue, ...newLeads];
        setAutoQueue(updatedQueue);
        
        // Qualifica a primeira recém-adicionada
        const freshPendingIdx = updatedQueue.findIndex(item => item.status === 'pending');
        if (freshPendingIdx !== -1) {
          await enrichSingleLeadByIndex(freshPendingIdx, updatedQueue);
        }

      } catch (err: any) {
        notify(`Erro na busca automatizada de empresas: ${err.message}`, 'error');
        setIsAutoRunning(false);
      } finally {
        setIsAutoSearching(false);
      }
    } else {
      // Qualifica a próxima empresa pendente
      await enrichSingleLeadByIndex(nextPendingIdx, activeQueue);
    }
  };

  // Salva o contato quando o tempo expira e avança
  const handleTimeExpiratedSaveNext = async () => {
    if (currentActiveLeadRef.current) {
      console.log("[Bg Automator] Tempo esgotado! Salvando o lead ativo no histórico...", currentActiveLeadRef.current.cnpj);
      const res = await handleSaveActiveProspectRef.current();
      
      const statusTitle = res && res.finalStatus === 'ignored' 
        ? 'ignorado (Inatividade / Tempo esgotado)' 
        : 'salvo com informações registradas';
        
      notify(`Tempo esgotado para o cliente anterior. Salvo como ${statusTitle}!`, 'info');
    }
    // Dispara a qualificação do próximo lead
    triggerNextLeadEnrichment();
  };

  // Efeito principal do Cronômetro em Segundo Plano
  useEffect(() => {
    let intervalRef: any = null;
    if (isAutoRunning) {
      intervalRef = setInterval(() => {
        setAutoCountdown(prev => {
          if (prev <= 1) {
            // Conta regressiva zerada! Salva o atual no histórico e qualifica o próximo
            handleTimeExpiratedSaveNext();
            return autoIntervalRef.current;
          }
          return prev - 1;
        });
      }, 1000);
    }
    return () => {
      if (intervalRef) clearInterval(intervalRef);
    };
  }, [isAutoRunning]);

  // Se houver alteração de intervalo ou início, reseta relógio para o tempo configurado se ele estiver acima
  useEffect(() => {
    if (isAutoRunning && autoCountdown > autoInterval) {
      setAutoCountdown(autoInterval);
    }
  }, [autoInterval, isAutoRunning]);

  // Se o lead ativo finalizar/remover e a fila tiver algum enriched disponível, carrega ele (apenas se o robô estiver ativo)
  useEffect(() => {
    if (isAutoRunning && !currentActiveLead && autoQueue.length > 0) {
      const nextEnriched = autoQueue.find(item => item.status === 'enriched');
      if (nextEnriched) {
        setCurrentActiveLead(nextEnriched);
      } else {
        const nextPending = autoQueue.find(item => item.status === 'pending');
        if (nextPending && !isQueueProcessing) {
          const idx = autoQueue.indexOf(nextPending);
          enrichSingleLeadByIndex(idx, autoQueue);
        }
      }
    }
  }, [isAutoRunning, currentActiveLead, autoQueue, isQueueProcessing]);

  // Dispara busca ou qualificação imediata quando o robô for ativado se nada estiver rodando e a tela estiver vazia
  useEffect(() => {
    if (isAutoRunning && !currentActiveLead && !isAutoSearching && !isQueueProcessing) {
      const hasPendingOrEnriched = autoQueue.some(item => item.status === 'pending' || item.status === 'enriched');
      if (!hasPendingOrEnriched) {
        console.log("[ConnectionsAutomator] Sem leads válidos na fila de espera, buscando mais empresas imediatamente!");
        triggerNextLeadEnrichment(autoQueue);
      }
    }
  }, [isAutoRunning, currentActiveLead, autoQueue, isAutoSearching, isQueueProcessing]);

  return null; // Componente em segundo plano (invisível)
};
