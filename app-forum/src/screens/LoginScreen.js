import React, { useState, useContext } from 'react'; // Importa useContext
import { View, Text, TextInput, StyleSheet, Alert, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import api from '../services/api';
import AuthContext from '../context/AuthContext'; // Importa o AuthContext

const LoginScreen = ({ navigation }) => {
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [identifierFocused, setIdentifierFocused] = useState(false);
  const [passwordFocused, setPasswordFocused] = useState(false);
  const { signIn } = useContext(AuthContext); // Pega a função signIn do contexto

  const handleLogin = async () => {
    try {
      setIsSubmitting(true);
      const response = await api.post('/auth/login', { identifier, password });
      Alert.alert('Sucesso', 'Login realizado com sucesso!');
      // Chamar signIn para salvar o token e atualizar o estado global
      await signIn(response.data.token, response.data.user); // Passa o token e os dados do usuário
      // Não precisa de navigation.replace('Home') aqui, o AppNavigator fará a transição
    } catch (error) {
      console.error('Erro no login:', error.response?.data || error.message);
      Alert.alert('Erro no Login', error.response?.data?.message || 'Ocorreu um erro ao tentar fazer login.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.brand}>
        <Ionicons name="logo-instagram" size={42} color="#FFFFFF" />
        <Text style={styles.brandTitle}>Jinky</Text>
        <Text style={styles.brandSubtitle}>Conecte-se e compartilhe momentos</Text>
      </View>

      <View style={styles.formCard}>
        <View style={[styles.inputWrapper, identifierFocused && styles.inputWrapperFocused]}>
          <Ionicons name="person-outline" size={20} color={identifierFocused ? '#4871E8' : '#AB729F'} style={styles.inputIcon} />
          <TextInput
            style={styles.textInput}
            placeholder="Usuário ou E-mail"
            placeholderTextColor="#AB729F"
            value={identifier}
            onChangeText={setIdentifier}
            autoCapitalize="none"
            onFocus={() => setIdentifierFocused(true)}
            onBlur={() => setIdentifierFocused(false)}
          />
        </View>
        <View style={[styles.inputWrapper, passwordFocused && styles.inputWrapperFocused]}>
          <Ionicons name="lock-closed-outline" size={20} color={passwordFocused ? '#4871E8' : '#AB729F'} style={styles.inputIcon} />
          <TextInput
            style={styles.textInput}
            placeholder="Senha"
            placeholderTextColor="#AB729F"
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            onFocus={() => setPasswordFocused(true)}
            onBlur={() => setPasswordFocused(false)}
          />
        </View>
        <TouchableOpacity style={[styles.primaryButton, isSubmitting && { opacity: 0.7 }]} onPress={handleLogin} disabled={isSubmitting}>
          <Text style={styles.primaryButtonText}>{isSubmitting ? 'Entrando...' : 'Entrar'}</Text>
        </TouchableOpacity>
      </View>

      <TouchableOpacity onPress={() => navigation.navigate('Register')}>
        <Text style={styles.registerText}>Não tem uma conta? Cadastre-se</Text>
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
    backgroundColor: '#2D1674',
  },
  brand: {
    alignItems: 'center',
    marginBottom: 16,
  },
  brandTitle: {
    marginTop: 8,
    fontSize: 28,
    fontWeight: 'bold',
    color: '#FFFFFF',
  },
  brandSubtitle: {
    marginTop: 4,
    color: '#EFE8FF',
  },
  input: {
    width: '100%',
    padding: 15,
    borderWidth: 1,
    borderColor: '#B175FF',
    borderRadius: 12,
    marginBottom: 15,
    backgroundColor: '#FFFFFF',
  },
  formCard: {
    width: '100%',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    marginTop: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 3,
    elevation: 5,
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#B175FF',
    borderRadius: 12,
    paddingHorizontal: 10,
    backgroundColor: '#FFFFFF',
    marginBottom: 12,
  },
  inputWrapperFocused: {
    borderColor: '#4871E8',
  },
  inputIcon: {
    marginRight: 8,
  },
  textInput: {
    flex: 1,
    paddingVertical: 12,
    color: '#2D1674',
  },
  primaryButton: {
    width: '100%',
    backgroundColor: '#4871E8',
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: 'bold',
  },
  registerText: {
    marginTop: 20,
    color: '#B175FF',
    textDecorationLine: 'underline',
  },
});

export default LoginScreen;