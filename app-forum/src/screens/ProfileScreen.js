// src/screens/ProfileScreen.js

import React, { useState, useEffect, useContext, useMemo } from 'react';
import {
  View, Text, StyleSheet, ScrollView, ActivityIndicator,
  Alert, Button, Image, TouchableOpacity, FlatList
} from 'react-native';
import AuthContext from '../context/AuthContext';
import api from '../services/api';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';

const ProfileScreen = ({ navigation }) => {
  const { signOut } = useContext(AuthContext);
  const [user, setUser] = useState(null);
  const [myPosts, setMyPosts] = useState([]);
  const [favoritePosts, setFavoritePosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('myPosts');
  const [viewMode, setViewMode] = useState('list'); // 'list' | 'grid'
  const [currentUserId, setCurrentUserId] = useState(null);

  useEffect(() => {
    // Adicionar um listener para focar na tela e recarregar os dados
    const unsubscribe = navigation.addListener('focus', () => {
      fetchProfileData();
    });
    return unsubscribe; // Limpar o listener
  }, [navigation]);

  const fetchProfileData = async () => {
    setLoading(true);
    try {
      const userToken = await AsyncStorage.getItem('userToken');
      if (!userToken) {
        Alert.alert('Erro', 'Token de autenticação não encontrado.');
        signOut();
        return;
      }

      const userDataString = await AsyncStorage.getItem('userData');
      if (userDataString) {
        const userData = JSON.parse(userDataString);
        setCurrentUserId(userData.id);
      }

      const userResponse = await api.get('/users/me', {
        headers: { Authorization: `Bearer ${userToken}` }
      });
      setUser(userResponse.data);

      const myPostsResponse = await api.get('/users/me/posts', {
        headers: { Authorization: `Bearer ${userToken}` }
      });
      setMyPosts(myPostsResponse.data);

      const favoritePostsResponse = await api.get('/users/me/favorites', {
        headers: { Authorization: `Bearer ${userToken}` }
      });
      // CORREÇÃO AQUI: Use favoritePostsResponse.data
      setFavoritePosts(favoritePostsResponse.data); // LINHA CORRIGIDA

    } catch (error) {
      console.error('Erro ao buscar dados do perfil:', error.response?.data || error.message);
      Alert.alert('Erro', error.response?.data?.message || 'Não foi possível carregar o perfil.');
      if (error.response?.status === 401 || error.response?.status === 403) {
        signOut();
      }
    } finally {
      setLoading(false);
    }
  };

  const totalLikes = useMemo(() => {
    try {
      return myPosts.reduce((sum, p) => sum + (p.likes_count || 0), 0);
    } catch {
      return 0;
    }
  }, [myPosts]);

  const renderPostItem = ({ item }) => (
    <TouchableOpacity onPress={() => navigation.navigate('PostDetail', { postId: item.id })}>
      <View style={styles.postCard}>
        <Text style={styles.postTitle}>{item.title}</Text>
        <Text style={styles.postContentPreview}>{item.content.substring(0, 100)}...</Text>
        <View style={styles.postStatsRow}>
            <Text style={styles.postStatItem}>{item.likes_count} Curtidas</Text>
            <Text style={styles.postStatItem}>{item.comments_count} Comentários</Text>
        </View>
      </View>
    </TouchableOpacity>
  );

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#4871E8" />
        <Text>Carregando perfil...</Text>
      </View>
    );
  }

  if (!user) {
    return (
      <View style={styles.loadingContainer}>
        <Text>Perfil não encontrado.</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
          <Ionicons name="arrow-back" size={28} color="#FFFFFF" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Meu Perfil</Text>
        <TouchableOpacity onPress={() => navigation.navigate('EditProfile', { user })} style={styles.editButton}>
          <Ionicons name="settings-outline" size={24} color="#FFFFFF" />
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.scrollViewContent}>
        {/* Capa e Info */}
        <View style={styles.cover}>
          <View style={styles.coverAccent} />
          <View style={styles.coverContent}>
            {user.profile_picture_url ? (
              <Image source={{ uri: `${api.defaults.baseURL.replace('/api', '')}${user.profile_picture_url}` }} style={styles.profilePicture} />
            ) : (
              <Ionicons name="person-circle" size={100} color="#ccc" style={styles.profilePicturePlaceholder} />
            )}
            <Text style={styles.username}>{user.username}</Text>
            <Text style={styles.email}>{user.email}</Text>
            <Text style={styles.memberSince}>Membro desde: {new Date(user.created_at).toLocaleDateString('pt-BR')}</Text>
            <View style={styles.metricsRow}>
              <View style={styles.metricBox}>
                <Text style={styles.metricValue}>{myPosts.length}</Text>
                <Text style={styles.metricLabel}>Posts</Text>
              </View>
              <View style={styles.metricBox}>
                <Text style={styles.metricValue}>{totalLikes}</Text>
                <Text style={styles.metricLabel}>Curtidas</Text>
              </View>
              <View style={styles.metricBox}>
                <Text style={styles.metricValue}>{favoritePosts.length}</Text>
                <Text style={styles.metricLabel}>Favoritos</Text>
              </View>
            </View>
            <View style={styles.actionsRow}>
              <TouchableOpacity style={styles.secondaryButton} onPress={() => navigation.navigate('EditProfile', { user })}>
                <Ionicons name="create-outline" size={18} color="#FFFFFF" />
                <Text style={styles.secondaryButtonText}>Editar perfil</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.ghostButton} onPress={() => Alert.alert('Compartilhar', 'Link do perfil copiado!')}>
                <Ionicons name="share-social-outline" size={18} color="#FFFFFF" />
                <Text style={styles.ghostButtonText}>Compartilhar</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>

        {/* Abas e alternância de visualização */}
        <View style={styles.tabsContainer}>
          <TouchableOpacity
            style={[styles.tabButton, activeTab === 'myPosts' && styles.activeTab]}
            onPress={() => setActiveTab('myPosts')}
          >
            <Text style={[styles.tabText, activeTab === 'myPosts' && styles.activeTabText]}>Meus Posts ({myPosts.length})</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.tabButton, activeTab === 'favorites' && styles.activeTab]}
            onPress={() => setActiveTab('favorites')}
          >
            <Text style={[styles.tabText, activeTab === 'favorites' && styles.activeTabText]}>Favoritos ({favoritePosts.length})</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.viewToggleRow}>
          <TouchableOpacity onPress={() => setViewMode('list')} style={[styles.viewToggleBtn, viewMode === 'list' && styles.viewToggleActive]}>
            <Ionicons name="list" size={18} color={viewMode === 'list' ? '#FFFFFF' : '#2D1674'} />
            <Text style={[styles.viewToggleText, viewMode === 'list' && styles.viewToggleTextActive]}>Lista</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={() => setViewMode('grid')} style={[styles.viewToggleBtn, viewMode === 'grid' && styles.viewToggleActive]}>
            <Ionicons name="grid-outline" size={18} color={viewMode === 'grid' ? '#FFFFFF' : '#2D1674'} />
            <Text style={[styles.viewToggleText, viewMode === 'grid' && styles.viewToggleTextActive]}>Grade</Text>
          </TouchableOpacity>
        </View>

        {/* Conteúdo da Aba Ativa */}
        {activeTab === 'myPosts' ? (
          myPosts.length > 0 ? (
            viewMode === 'list' ? (
              <FlatList
                data={myPosts}
                keyExtractor={(item) => item.id.toString()}
                renderItem={renderPostItem}
                scrollEnabled={false}
                contentContainerStyle={styles.postListContent}
              />
            ) : (
              <GridPosts data={myPosts} navigation={navigation} />
            )
          ) : (
            <Text style={styles.noContentText}>Você ainda não fez nenhum post.</Text>
          )
        ) : (
          favoritePosts.length > 0 ? (
            viewMode === 'list' ? (
              <FlatList
                data={favoritePosts}
                keyExtractor={(item) => item.id.toString()}
                renderItem={renderPostItem}
                scrollEnabled={false}
                contentContainerStyle={styles.postListContent}
              />
            ) : (
              <GridPosts data={favoritePosts} navigation={navigation} />
            )
          ) : (
            <Text style={styles.noContentText}>Você ainda não favoritou nenhum post.</Text>
          )
        )}
      </ScrollView>
    </View>
  );
};

const GridPosts = ({ data, navigation }) => {
  return (
    <View style={styles.gridContainer}>
      {data.map((item) => (
        <TouchableOpacity key={item.id} style={styles.gridItem} onPress={() => navigation.navigate('PostDetail', { postId: item.id })}>
          {item.image_url ? (
            <Image source={{ uri: `http://localhost:3001${item.image_url}` }} style={styles.gridImage} />
          ) : (
            <View style={styles.gridFallback}>
              <Ionicons name="document-text-outline" size={24} color="#2D1674" />
              <Text numberOfLines={2} style={styles.gridFallbackText}>{item.title}</Text>
            </View>
          )}
        </TouchableOpacity>
      ))}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f0f2f5',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 15,
    paddingVertical: 10,
    backgroundColor: '#2D1674',
    borderBottomWidth: 0,
    paddingTop: 40,
  },
  backButton: {
    padding: 5,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#FFFFFF',
  },
  editButton: {
    padding: 5,
  },
  scrollViewContent: {
    paddingBottom: 20,
  },
  cover: {
    backgroundColor: '#2D1674',
    marginHorizontal: 0,
    marginBottom: 10,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
    overflow: 'hidden',
  },
  coverAccent: {
    height: 40,
    backgroundColor: '#B175FF',
    opacity: 0.2,
  },
  coverContent: {
    alignItems: 'center',
    padding: 16,
  },
  profilePicture: {
    width: 100,
    height: 100,
    borderRadius: 50,
    marginBottom: 15,
    borderWidth: 2,
    borderColor: '#B175FF',
  },
  profilePicturePlaceholder: {
    marginBottom: 15,
  },
  username: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#FFFFFF',
    marginBottom: 5,
  },
  email: {
    fontSize: 16,
    color: '#EFE8FF',
    marginBottom: 5,
  },
  memberSince: {
    fontSize: 14,
    color: '#EFE8FF',
  },
  metricsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    width: '100%',
    marginTop: 12,
  },
  metricBox: {
    flex: 1,
    alignItems: 'center',
  },
  metricValue: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: 'bold',
  },
  metricLabel: {
    color: '#EFE8FF',
    fontSize: 12,
  },
  actionsRow: {
    flexDirection: 'row',
    marginTop: 14,
  },
  secondaryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#4871E8',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 10,
    marginRight: 10,
  },
  secondaryButtonText: {
    color: '#FFFFFF',
    fontWeight: 'bold',
  },
  ghostButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderColor: '#B175FF',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 10,
  },
  ghostButtonText: {
    color: '#FFFFFF',
    fontWeight: 'bold',
  },
  tabsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginHorizontal: 15,
    marginTop: 10,
    backgroundColor: '#fff',
    borderRadius: 10,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 3,
  },
  tabButton: {
    flex: 1,
    paddingVertical: 12,
    alignItems: 'center',
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  activeTab: {
    borderBottomColor: '#4871E8',
  },
  tabText: {
    fontSize: 16,
    fontWeight: '500',
    color: '#666',
  },
  activeTabText: {
    color: '#4871E8',
  },
  viewToggleRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    marginHorizontal: 15,
    marginTop: 8,
  },
  viewToggleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#2D1674',
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 8,
    marginLeft: 8,
  },
  viewToggleActive: {
    backgroundColor: '#2D1674',
  },
  viewToggleText: {
    marginLeft: 6,
    color: '#2D1674',
    fontWeight: '600',
  },
  viewToggleTextActive: {
    color: '#FFFFFF',
  },
  postListContent: {
    paddingHorizontal: 15,
    paddingTop: 10,
    paddingBottom: 20,
  },
  gridContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: 8,
    paddingTop: 10,
    paddingBottom: 20,
  },
  gridItem: {
    width: '33.33%',
    aspectRatio: 1,
    padding: 4,
  },
  gridImage: {
    width: '100%',
    height: '100%',
    borderRadius: 8,
  },
  gridFallback: {
    flex: 1,
    backgroundColor: '#EFE8FF',
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 6,
  },
  gridFallbackText: {
    marginTop: 6,
    color: '#2D1674',
    fontSize: 12,
    textAlign: 'center',
  },
  postCard: {
    backgroundColor: '#fff',
    padding: 15,
    borderRadius: 10,
    marginBottom: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 3,
  },
  postTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 5,
    color: '#333',
  },
  postContentPreview: {
    fontSize: 14,
    color: '#666',
    marginBottom: 10,
  },
  postStatsRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    borderTopWidth: 1,
    borderTopColor: '#eee',
    paddingTop: 8,
  },
  postStatItem: {
    fontSize: 13,
    color: '#888',
  },
  noContentText: {
    textAlign: 'center',
    marginTop: 30,
    fontSize: 16,
    color: '#777',
    marginHorizontal: 15,
  },
});

export default ProfileScreen;