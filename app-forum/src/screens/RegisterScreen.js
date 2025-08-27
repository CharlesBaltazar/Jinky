// src/screens/RegisterScreen.js

import React, { useState } from 'react';
import { View, Text, TextInput, StyleSheet, Alert, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import api from '../services/api'; // Importa a instância do Axios

const RegisterScreen = ({ navigation }) => {
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [uFocused, setUFocused] = useState(false);
  const [eFocused, setEFocused] = useState(false);
  const [pFocused, setPFocused] = useState(false);

  const handleRegister = async () => {
    try {
      setIsSubmitting(true);
      const response = await api.post('/auth/register', { username, email, password });
      // console.log('Cadastro bem-sucedido:', response.data);
      Alert.alert('Sucesso', 'Usuário cadastrado com sucesso! Faça login para continuar.');
      navigation.navigate('Login'); // Volta para a tela de login após o cadastro
    } catch (error) {
      console.error('Erro no cadastro:', error.response?.data || error.message);
      Alert.alert('Erro no Cadastro', error.response?.data?.message || 'Ocorreu um erro ao tentar cadastrar.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.brand}>
        <Ionicons name="logo-instagram" size={42} color="#FFFFFF" />
        <Text style={styles.brandTitle}>Jinky</Text>
        <Text style={styles.brandSubtitle}>Junte-se à comunidade agora</Text>
      </View>

      <View style={styles.formCard}>
        <View style={[styles.inputWrapper, uFocused && styles.inputWrapperFocused]}>
          <Ionicons name="person-outline" size={20} color={uFocused ? '#4871E8' : '#AB729F'} style={styles.inputIcon} />
          <TextInput
            style={styles.textInput}
            placeholder="Nome de Usuário"
            placeholderTextColor="#AB729F"
            value={username}
            onChangeText={setUsername}
            autoCapitalize="none"
            onFocus={() => setUFocused(true)}
            onBlur={() => setUFocused(false)}
          />
        </View>
        <View style={[styles.inputWrapper, eFocused && styles.inputWrapperFocused]}>
          <Ionicons name="mail-outline" size={20} color={eFocused ? '#4871E8' : '#AB729F'} style={styles.inputIcon} />
          <TextInput
            style={styles.textInput}
            placeholder="E-mail"
            placeholderTextColor="#AB729F"
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
            autoCapitalize="none"
            onFocus={() => setEFocused(true)}
            onBlur={() => setEFocused(false)}
          />
        </View>
        <View style={[styles.inputWrapper, pFocused && styles.inputWrapperFocused]}>
          <Ionicons name="lock-closed-outline" size={20} color={pFocused ? '#4871E8' : '#AB729F'} style={styles.inputIcon} />
          <TextInput
            style={styles.textInput}
            placeholder="Senha"
            placeholderTextColor="#AB729F"
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            onFocus={() => setPFocused(true)}
            onBlur={() => setPFocused(false)}
          />
        </View>
        <TouchableOpacity style={[styles.primaryButton, isSubmitting && { opacity: 0.7 }]} onPress={handleRegister} disabled={isSubmitting}>
          <Text style={styles.primaryButtonText}>{isSubmitting ? 'Cadastrando...' : 'Cadastrar'}</Text>
        </TouchableOpacity>
      </View>

      <TouchableOpacity onPress={() => navigation.navigate('Login')}>
        <Text style={styles.loginText}>Já tem uma conta? Faça login</Text>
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
  loginText: {
    marginTop: 20,
    color: '#B175FF',
    textDecorationLine: 'underline',
  },
});

export default RegisterScreen;