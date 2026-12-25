import type { AuthError } from '@supabase/supabase-js';

const messages: Record<string, string> = {
  invalid_credentials: 'E-mail ou senha incorretos.',
  email_not_confirmed: 'Confirme seu e-mail pelo link que enviamos antes de entrar.',
  email_address_invalid: 'Esse e-mail não é válido.',
  email_address_not_authorized:
    'Este ambiente de teste só envia e-mail para a equipe do projeto.',
  over_email_send_rate_limit: 'Muitos e-mails enviados. Tente de novo mais tarde.',
  over_request_rate_limit: 'Muitas tentativas. Aguarde um pouco.',
  user_already_exists: 'Esse e-mail já tem cadastro. Use "Entrar".',
  weak_password: 'Senha fraca. Use uma senha mais longa.',
};

export function authMessage(error: AuthError) {
  return messages[error.code ?? ''] ?? 'Não foi possível concluir. Verifique a conexão e tente de novo.';
}
