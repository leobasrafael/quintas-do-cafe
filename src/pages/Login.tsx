import { useEffect, useState, type FormEvent } from 'react';
import { Alert, Button, Card, Input, Text } from '@simple-ds/react';
import { adminUsuarios, supabase, traduzErro } from '../lib/supabase';
import { Logo } from '../components/Logo';

export default function Login() {
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  // O primeiro administrador é sempre este e-mail (também exigido pela função admin-usuarios).
  const EMAIL_ADMIN = 'leobas.rafael@gmail.com';
  const [nome, setNome] = useState('');
  const [erro, setErro] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [semAdmin, setSemAdmin] = useState(false);

  useEffect(() => {
    supabase.rpc('existe_admin').then(({ data }) => {
      setSemAdmin(data === false);
      if (data === false) setEmail(EMAIL_ADMIN);
    });
  }, []);

  async function entrar(e: FormEvent) {
    e.preventDefault();
    setErro('');
    setEnviando(true);
    try {
      if (semAdmin) {
        await adminUsuarios({ acao: 'bootstrap', email: email.trim(), senha, nome: nome.trim() });
      }
      const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password: senha });
      if (error) throw new Error(traduzErro(error.message));
    } catch (err) {
      setErro((err as Error).message);
    } finally {
      setEnviando(false);
    }
  }

  async function esqueci() {
    if (!email.trim()) { setErro('Digite seu e-mail para receber o link de nova senha'); return; }
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: location.origin });
    setErro(error ? traduzErro(error.message) : '');
    if (!error) alertOk();
  }
  const [ok, setOk] = useState(false);
  const alertOk = () => setOk(true);

  return (
    <div className="center-screen">
      <div className="login-box">
        <Card>
          <Card.Body>
            <form className="stack" onSubmit={entrar}>
              <Logo />
              <Text as="h1" variant="titleMd">{semAdmin ? 'Criar administrador' : 'Entrar'}</Text>
              {semAdmin && (
                <Alert variant="info" message="Primeiro acesso: este será o usuário administrador do app." />
              )}
              {semAdmin && <Input label="Seu nome" value={nome} onChange={(e) => setNome(e.target.value)} width="fill" />}
              <Input label="E-mail" type="email" value={email} onChange={(e) => setEmail(e.target.value)} width="fill" autoComplete="username" readOnly={semAdmin} />
              <Input label="Senha" type="password" value={senha} onChange={(e) => setSenha(e.target.value)} width="fill"
                autoComplete={semAdmin ? 'new-password' : 'current-password'} hint={semAdmin ? 'Mínimo de 6 caracteres' : undefined} />
              {erro && <Alert variant="error" message={erro} />}
              {ok && <Alert variant="success" message="Enviamos um link para redefinir a senha no seu e-mail." />}
              <Button type="submit" label={semAdmin ? 'Criar e entrar' : 'Entrar'} width="fill" size="lg" isLoading={enviando} />
              {!semAdmin && <Button variant="link" label="Esqueci minha senha" onClick={esqueci} />}
            </form>
          </Card.Body>
        </Card>
      </div>
    </div>
  );
}
