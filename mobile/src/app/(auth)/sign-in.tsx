import { LinearGradient } from 'expo-linear-gradient';
import { useState } from 'react';
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { authMessage } from '@/features/auth/errors';
import { supabase } from '@/lib/supabase';
import { images } from '@/theme/images';
import { fonts, useTheme } from '@/theme/theme';

const MIN_PASSWORD = 8;

export default function SignInScreen() {
  const theme = useTheme();
  const inputColors = { backgroundColor: theme.surface, borderColor: theme.border, color: theme.text };
  const [isSignUp, setIsSignUp] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  const canSubmit =
    !busy && email.includes('@') && password.length >= (isSignUp ? MIN_PASSWORD : 1);

  async function submit() {
    if (!canSubmit) return;
    setBusy(true);
    setMessage('');
    const credentials = { email: email.trim(), password };
    try {
      const { data, error } = isSignUp
        ? await supabase.auth.signUp(credentials)
        : await supabase.auth.signInWithPassword(credentials);
      if (error) {
        setMessage(authMessage(error));
      } else if (!data.session) {
        // cadastro com confirmação de e-mail ligada
        setIsSignUp(false);
        setPassword('');
        setMessage('Enviamos um link de confirmação. Abra o e-mail e depois entre aqui.');
      }
      // com sessão, a guarda de rotas troca de tela sozinha
    } finally {
      setBusy(false);
    }
  }

  return (
    <KeyboardAvoidingView
      style={[styles.flex, { backgroundColor: theme.background }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <View style={styles.hero}>
          <Image source={images.avenue} style={styles.heroImage} resizeMode="cover" />
          <LinearGradient
            colors={['transparent', theme.background]}
            locations={[0.3, 1]}
            style={StyleSheet.absoluteFill}
          />
        </View>

        <View style={styles.form}>
          <View style={styles.brand}>
            <Image source={images.mark} style={styles.mark} resizeMode="contain" />
            <Image
              source={images.wordmark}
              style={styles.wordmark}
              resizeMode="contain"
              tintColor={theme.text}
              accessibilityLabel="URBIX"
            />
            <Image
              source={images.tagline}
              style={styles.tagline}
              resizeMode="contain"
              tintColor={theme.textMuted}
              accessibilityLabel="A sua cidade em tempo real"
            />
          </View>

          <TextInput
            style={[styles.input, inputColors]}
            accessibilityLabel="E-mail"
            placeholder="E-mail"
            placeholderTextColor={theme.textMuted}
            autoCapitalize="none"
            autoComplete="email"
            autoCorrect={false}
            keyboardType="email-address"
            value={email}
            onChangeText={setEmail}
          />
          <TextInput
            style={[styles.input, inputColors]}
            accessibilityLabel="Senha"
            placeholder={isSignUp ? `Senha (mínimo ${MIN_PASSWORD} caracteres)` : 'Senha'}
            placeholderTextColor={theme.textMuted}
            autoCapitalize="none"
            autoComplete={isSignUp ? 'new-password' : 'current-password'}
            secureTextEntry
            value={password}
            onChangeText={setPassword}
            onSubmitEditing={submit}
          />

          {message ? <Text style={[styles.message, { color: theme.text }]}>{message}</Text> : null}

          <Pressable
            accessibilityRole="button"
            style={[styles.button, { backgroundColor: theme.accent }, !canSubmit && styles.disabled]}
            disabled={!canSubmit}
            onPress={submit}>
            {busy ? (
              <ActivityIndicator color={theme.onAccent} />
            ) : (
              <Text style={[styles.buttonText, { color: theme.onAccent }]}>
                {isSignUp ? 'Criar conta' : 'Entrar'}
              </Text>
            )}
          </Pressable>

          <Pressable
            accessibilityRole="button"
            style={styles.switch}
            onPress={() => {
              setIsSignUp(!isSignUp);
              setMessage('');
            }}>
            <Text style={[styles.link, { color: theme.text }]}>
              {isSignUp ? 'Já tenho conta' : 'Criar uma conta'}
            </Text>
          </Pressable>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  scroll: { flexGrow: 1, width: '100%', maxWidth: 520, alignSelf: 'center', paddingBottom: 32 },
  hero: { height: 300 },
  heroImage: { width: '100%', height: '100%' },
  form: { marginTop: -96, paddingHorizontal: 24, gap: 16 },
  brand: { alignItems: 'center', gap: 12, marginBottom: 16 },
  mark: { width: 92, height: 80 },
  wordmark: { width: 208, height: 40 },
  tagline: { width: 208, height: 21 },
  input: { height: 54, borderRadius: 16, borderWidth: 1, paddingHorizontal: 16, fontSize: 16, fontFamily: fonts.regular },
  message: { textAlign: 'center', fontFamily: fonts.medium, fontSize: 14 },
  button: { height: 54, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  disabled: { opacity: 0.45 },
  buttonText: { fontFamily: fonts.bold, fontSize: 16 },
  switch: { height: 44, alignItems: 'center', justifyContent: 'center' },
  link: { fontFamily: fonts.semibold, fontSize: 14 },
});
