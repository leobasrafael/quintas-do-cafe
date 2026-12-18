import { useState } from 'react';
import { Alert, Button, Card, Input, Text } from '@simple-ds/react';
import { supabase, traduzErro } from '../lib/supabase';
import { useAuth } from '../lib/auth';
import { Logo } from '../components/Logo';

export default function NovaSenha() {
  const { fimRecuperacao } = useAuth();
  const [senha, setSenha] = useState('');
  const [erro, setErro] = useState('');
  const [salvando, setSalvando] = useState(false);
  async function salvar() {
    if (senha.length < 6) { setErro('A senha precisa ter pelo menos 6 caracteres'); return; }
    setSalvando(true);
    const { error } = await supabase.auth.updateUser({ password: senha });
    setSalvando(false);
    if (error) setErro(traduzErro(error.message)); else fimRecuperacao();
  }
  return (
    <div className="center-screen"><div className="login-box"><Card><Card.Body>
      <div className="stack">
        <Logo />
        <Text as="h1" variant="titleMd">Criar nova senha</Text>
        <Input label="Nova senha" type="password" value={senha} onChange={(e) => setSenha(e.target.value)} width="fill" autoComplete="new-password" />
        {erro && <Alert variant="error" message={erro} />}
        <Button label="Salvar senha" width="fill" size="lg" isLoading={salvando} onClick={salvar} />
      </div>
    </Card.Body></Card></div></div>
  );
}
