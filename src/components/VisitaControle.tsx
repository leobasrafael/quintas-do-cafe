import { useEffect, useState } from 'react';
import { Alert, Button, Card, Input, Modal, Text, toast } from '@simple-ds/react';
import { LocationRegular, DoorArrowLeftRegular } from '@fluentui/react-icons';
import { check, supabase } from '../lib/supabase';
import { pegarPosicao } from '../lib/geo';
import { dataHora, duracao } from '../lib/format';
import { useAuth } from '../lib/auth';
import type { Visita } from '../lib/types';

type VisitaAberta = Visita & { clientes: { nome: string } | null };

/** Visita aberta (check-in sem check-out) do colaborador logado. */
export function useVisitaAberta() {
  const { profile } = useAuth();
  const [visita, setVisita] = useState<VisitaAberta | null>(null);
  const [carregando, setCarregando] = useState(true);
  async function recarregar() {
    const { data } = await supabase.from('visitas').select('*, clientes(nome)').eq('repositor_id', profile!.id).is('checkout_em', null).order('checkin_em', { ascending: false }).limit(1).maybeSingle();
    setVisita((data as VisitaAberta) ?? null);
    setCarregando(false);
  }
  useEffect(() => { recarregar(); /* eslint-disable-next-line */ }, []);
  return { visita, carregando, recarregar };
}

/** Bloco de check-in / check-out com geolocalização. */
export function VisitaControle({ clienteId, clienteNome, listaId, onChange }: { clienteId: string; clienteNome: string; listaId?: string; onChange?: () => void }) {
  const { visita, carregando, recarregar } = useVisitaAberta();
  const [ocupado, setOcupado] = useState(false);
  const [checkout, setCheckout] = useState(false);
  const [obs, setObs] = useState('');
  const [tick, setTick] = useState(0);
  useEffect(() => { const t = setInterval(() => setTick((x) => x + 1), 30000); return () => clearInterval(t); }, []);
  void tick;

  async function fazerCheckin() {
    setOcupado(true);
    try {
      const p = await pegarPosicao();
      const v = check(await supabase.rpc('fazer_checkin', { p_cliente_id: clienteId, p_lat: p.lat, p_lng: p.lng, p_lista_id: listaId ?? null })) as Visita;
      if (v.checkin_no_local === false) toast.alert(`Check-in feito, mas você está a ${v.checkin_distancia_m} m do cliente. O administrador verá este aviso.`);
      else toast.success('Check-in feito');
      await recarregar(); onChange?.();
    } catch (e) { toast.error((e as Error).message); } finally { setOcupado(false); }
  }

  async function fazerCheckout() {
    if (!visita) return;
    setOcupado(true);
    try {
      let p: { lat: number | null; lng: number | null } = { lat: null, lng: null };
      try { p = await pegarPosicao(); } catch { /* check-out continua sem GPS */ }
      check(await supabase.rpc('fazer_checkout', { p_visita_id: visita.id, p_lat: p.lat, p_lng: p.lng, p_observacoes: obs || null }));
      toast.success('Check-out feito');
      setCheckout(false); setObs('');
      await recarregar(); onChange?.();
    } catch (e) { toast.error((e as Error).message); } finally { setOcupado(false); }
  }

  if (carregando) return null;
  const aqui = visita && visita.cliente_id === clienteId;
  const outro = visita && visita.cliente_id !== clienteId;

  return (
    <Card bordered>
      <Card.Body>
        <div className="stack-sm">
          {aqui ? (
            <>
              <Text as="p" variant="titleSm">Você está em {clienteNome}</Text>
              <Text as="p" variant="bodySm">Check-in às {dataHora(visita!.checkin_em)} · há {duracao(visita!.checkin_em, null)}
                {visita!.checkin_distancia_m != null ? ` · ${visita!.checkin_distancia_m} m do ponto cadastrado` : ''}</Text>
              <Button label="Fazer check-out" iconLeft={<DoorArrowLeftRegular />} width="fill" size="lg" variant="ghost" onClick={() => setCheckout(true)} />
            </>
          ) : outro ? (
            <Alert variant="alert" message={`Você ainda está com check-in aberto em ${visita!.clientes?.nome}. Faça o check-out lá antes de entrar neste cliente.`} />
          ) : (
            <>
              <Text as="p" variant="titleSm">Chegou em {clienteNome}?</Text>
              <Text as="p" variant="bodySm">O check-in registra sua localização atual.</Text>
              <Button label="Fazer check-in" iconLeft={<LocationRegular />} width="fill" size="lg" isLoading={ocupado} onClick={fazerCheckin} />
            </>
          )}
        </div>
      </Card.Body>
      {checkout && (
        <Modal isOpen onClose={() => setCheckout(false)} title="Check-out"
          primaryLabel="Confirmar check-out" onPrimary={fazerCheckout} primaryLoading={ocupado}
          secondaryLabel="Voltar" onSecondary={() => setCheckout(false)}>
          <div className="stack">
            <Text as="p" variant="bodyMd">Registrar a saída de {clienteNome}?</Text>
            <Input type="textbox" label="Observações da visita (opcional)" value={obs} onChange={(e) => setObs(e.target.value)} width="fill" />
          </div>
        </Modal>
      )}
    </Card>
  );
}
