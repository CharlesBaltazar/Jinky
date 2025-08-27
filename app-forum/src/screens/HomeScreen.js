// src/screens/HomeScreen.js

import React, { useState, useEffect, useContext, useMemo } from 'react';
import {
  View, Text, StyleSheet, Alert,
  FlatList, TextInput, TouchableOpacity, ActivityIndicator, Image, Modal, Platform
} from 'react-native';
import AuthContext from '../context/AuthContext';
import api from '../services/api';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker'; // <-- Novo

const HomeScreen = ({ navigation }) => {
  const { signOut } = useContext(AuthContext);
  const [posts, setPosts] = useState([]);
  const [newPostTitle, setNewPostTitle] = useState('');
  const [newPostContent, setNewPostContent] = useState('');
  const [loadingPosts, setLoadingPosts] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [userLikes, setUserLikes] = useState({});
  const [currentUserId, setCurrentUserId] = useState(null);
  const [newPostImageUri, setNewPostImageUri] = useState(null); // <-- Novo: URI da imagem do novo post
  const [showComposer, setShowComposer] = useState(false);
  const baseHost = useMemo(() => (api?.defaults?.baseURL || '').replace('/api', ''), []);
  const [currentUserProfileUrl, setCurrentUserProfileUrl] = useState(null);
  const [currentUsername, setCurrentUsername] = useState('');

  useEffect(() => {
    const loadUserId = async () => {
      try {
        const userDataString = await AsyncStorage.getItem('userData');
        if (userDataString) {
          const userData = JSON.parse(userDataString);
          setCurrentUserId(userData.id);
          setCurrentUserProfileUrl(userData.profile_picture_url || null);
          setCurrentUsername(userData.username || '');
        }
      } catch (error) {
        console.error('Erro ao carregar dados do usuário do AsyncStorage:', error);
      }
    };
    loadUserId();
    fetchPosts();

    // Pedir permissão para acessar a galeria de imagens
    (async () => {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permissão Negada', 'Desculpe, precisamos de permissões de galeria para isso funcionar!');
      }
    })();
  }, [searchTerm, currentUserId]);

  const fetchPosts = async () => {
    setLoadingPosts(true);
    try {
      const response = await api.get(`/posts?q=${searchTerm}`);

      // Atualiza o estado de likes do usuário com base nos posts buscados
      // Para o feedback visual persistente, esta parte é crucial
      let initialUserLikes = {};
      if (currentUserId) {
        try {
          const likesResponse = await api.get(`/users/${currentUserId}/likes`, {
            headers: { Authorization: `Bearer ${await AsyncStorage.getItem('userToken')}` }
          });
          likesResponse.data.forEach(like => {
            initialUserLikes[like.post_id] = true;
          });
        } catch (likesError) {
          console.error('Erro ao buscar likes do usuário para inicialização:', likesError.response?.data || likesError.message);
        }
      }
      setUserLikes(initialUserLikes);

      setPosts(response.data);
    } catch (error) {
      console.error('Erro ao buscar posts:', error.response?.data || error.message);
      Alert.alert('Erro', 'Não foi possível carregar os posts.');
    } finally {
      setLoadingPosts(false);
    }
  };

  const pickPostImage = async () => {
    let result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.Images,
      allowsEditing: true,
      aspect: [4, 3], // Ajuste conforme preferir
      quality: 0.8,
    });

    if (!result.canceled) {
      setNewPostImageUri(result.assets[0].uri);
    }
  };

  const handleCreatePost = async () => {
    if (!newPostTitle.trim() || !newPostContent.trim()) {
      Alert.alert('Erro', 'Título e conteúdo do post não podem ser vazios.');
      return false;
    }

    setIsSubmitting(true);
    try {
      const userToken = await AsyncStorage.getItem('userToken');
      if (!userToken) {
        Alert.alert('Erro de Autenticação', 'Você precisa estar logado para criar um post.');
        signOut();
        return false;
      }

      let imageUrlToSave = null;
      if (newPostImageUri) {
        // Faça o upload da imagem do post primeiro
        const formData = new FormData();
        const fallbackName = `post_${currentUserId || 'user'}_${Date.now()}`;
        const filenameFromUri = newPostImageUri.split('/').pop();
        const filename = filenameFromUri || `${fallbackName}.jpg`;
        const match = /(\.\w+)$/.exec(filename);
        const ext = match ? match[1].replace('.', '') : 'jpg';
        const mimeType = `image/${ext}`;

        try {
          if (Platform.OS === 'web') {
            // Em web precisamos transformar a URI em Blob/File
            const res = await fetch(newPostImageUri);
            const blob = await res.blob();
            const file = new File([blob], `${fallbackName}.${ext}`, { type: mimeType });
            formData.append('postImage', file);
          } else {
            // iOS/Android
            formData.append('postImage', {
              uri: Platform.OS === 'android' ? newPostImageUri : newPostImageUri.replace('file://', ''),
              name: `${fallbackName}.${ext}`,
              type: mimeType,
            });
          }

          const uploadResponse = await api.post('/upload/post-image', formData, {
            headers: {
              // Não defina Content-Type manualmente; deixe o Axios gerar o boundary
              Authorization: `Bearer ${userToken}`,
            },
          });
          imageUrlToSave = uploadResponse.data.imageUrl; // URL retornada pelo backend
        } catch (uploadError) {
          console.error('Erro ao fazer upload da imagem do post:', uploadError.response?.data || uploadError.message);
          Alert.alert('Erro de Upload', uploadError.response?.data?.message || 'Não foi possível fazer upload da imagem do post.');
          setIsSubmitting(false);
          return false;
        }
      }

      await api.post(
        '/posts',
        { title: newPostTitle, content: newPostContent, image_url: imageUrlToSave }, // Envia a URL da imagem
        { headers: { Authorization: `Bearer ${userToken}` } }
      );

      Alert.alert('Sucesso', 'Post criado com sucesso!');
      setNewPostTitle('');
      setNewPostContent('');
      setNewPostImageUri(null); // Limpa a imagem selecionada
      fetchPosts(); // Recarrega os posts
      return true;
    } catch (error) {
      console.error('Erro ao criar post:', error.response?.data || error.message);
      Alert.alert('Erro ao Criar Post', error.response?.data?.message || 'Ocorreu um erro ao criar o post.');
      if (error.response?.status === 401 || error.response?.status === 403) {
        signOut();
      }
      return false;
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleToggleLike = async (postId) => {
    try {
      const userToken = await AsyncStorage.getItem('userToken');
      if (!userToken) {
        Alert.alert('Erro', 'Você precisa estar logado para curtir posts.');
        signOut();
        return;
      }
      const response = await api.post(
        `/posts/${postId}/like`,
        {},
        { headers: { Authorization: `Bearer ${userToken}` } }
      );

      const liked = response.data.liked;
      setUserLikes(prevLikes => ({
        ...prevLikes,
        [postId]: liked,
      }));

      setPosts(prevPosts =>
        prevPosts.map(post =>
          post.id === postId
            ? { ...post, likes_count: liked ? post.likes_count + 1 : Math.max(0, post.likes_count - 1) }
            : post
        )
      );

    } catch (error) {
      console.error('Erro ao curtir/descurtir:', error.response?.data || error.message);
      Alert.alert('Erro', error.response?.data?.message || 'Não foi possível processar o like.');
      if (error.response?.status === 401 || error.response?.status === 403) {
        signOut();
      }
    }
  };

  const handleToggleFavorite = async (postId) => {
    try {
      const userToken = await AsyncStorage.getItem('userToken');
      if (!userToken) {
        Alert.alert('Erro', 'Você precisa estar logado para favoritar posts.');
        signOut();
        return;
      }
      const response = await api.post(
        `/posts/${postId}/favorite`,
        {},
        { headers: { Authorization: `Bearer ${userToken}` } }
      );
      Alert.alert('Sucesso', response.data.message);
    } catch (error) {
      console.error('Erro ao favoritar/desfavoritar:', error.response?.data || error.message);
      Alert.alert('Erro', error.response?.data?.message || 'Não foi possível processar o favorito.');
      if (error.response?.status === 401 || error.response?.status === 403) {
        signOut();
      }
    }
  };

  const handleLogout = () => {
    console.log('Botão de logout clicado!');
    Alert.alert('Sair', 'Deseja realmente sair?', [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Sair', onPress: signOut() }])}

  const renderPostItem = ({ item }) => (
    <View style={styles.postCard}>
      <View style={styles.postHeader}>
        {item.profile_picture_url ? (
          <Image source={{ uri: `${baseHost}${item.profile_picture_url}` }} style={styles.profilePicture} />
        ) : (
          <Ionicons name="person-circle" size={40} color="#ccc" style={styles.profilePicturePlaceholder} />
        )}
        <Text style={styles.postUsername}>{item.username}</Text>
        {item.user_id === currentUserId && (
          <View style={styles.postActionsRow}>
            <TouchableOpacity style={styles.postActionBtn} onPress={() => openEditPostModal(item)}>
              <Ionicons name="create-outline" size={18} color="#4871E8" />
              <Text style={styles.postActionText}>Editar</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.postActionBtn} onPress={() => deletePost(item)}>
              <Ionicons name="trash-outline" size={18} color="#E5484D" />
              <Text style={[styles.postActionText, { color: '#E5484D' }]}>Excluir</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>
      <Text style={styles.postTitle}>{item.title}</Text>
      <Text style={styles.postContent}>{item.content}</Text>
      {item.image_url && <Image source={{ uri: `${baseHost}${item.image_url}` }} style={styles.postImage} />}
      <View style={styles.postFooter}>
        <TouchableOpacity style={styles.interactionButton} onPress={() => handleToggleLike(item.id)}>
          <Ionicons
            name={userLikes[item.id] ? 'heart' : 'heart-outline'}
            size={24}
            color={userLikes[item.id] ? 'red' : '#666'}
          />
          <Text style={styles.interactionText}>{item.likes_count}</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.interactionButton} onPress={() => navigation.navigate('PostDetail', { postId: item.id })}>
          <Ionicons name="chatbubble-outline" size={24} color="#666" />
          <Text style={styles.interactionText}>{item.comments_count}</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.interactionButton} onPress={() => handleToggleFavorite(item.id)}>
          <Ionicons name="bookmark-outline" size={24} color="#666" />
        </TouchableOpacity>

        <TouchableOpacity style={styles.interactionButton} onPress={() => Alert.alert('Compartilhar', 'Funcionalidade de compartilhamento em breve!')}>
          <Ionicons name="paper-plane-outline" size={24} color="#666" />
        </TouchableOpacity>
      </View>
    </View>
  );

  const [actionsPostId, setActionsPostId] = useState(null);
  const openPostActions = (post) => {
    setActionsPostId(prev => (prev === post.id ? null : post.id));
  };

  const [editPost, setEditPost] = useState(null);
  const [editTitle, setEditTitle] = useState('');
  const [editContent, setEditContent] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);

  const openEditPostModal = (post) => {
    setEditPost(post);
    setEditTitle(post.title);
    setEditContent(post.content);
  };

  const savePostEdit = async () => {
    if (!editPost) return;
    if (!editTitle.trim() || !editContent.trim()) {
      Alert.alert('Erro', 'Título e conteúdo não podem ser vazios.');
      return;
    }
    setSavingEdit(true);
    try {
      const userToken = await AsyncStorage.getItem('userToken');
      await api.put(`/posts/${editPost.id}`, { title: editTitle, content: editContent }, {
        headers: { Authorization: `Bearer ${userToken}` }
      });
      Alert.alert('Sucesso', 'Post atualizado com sucesso.');
      setEditPost(null);
      fetchPosts();
    } catch (e) {
      console.error('Erro ao atualizar post:', e.response?.data || e.message);
      Alert.alert('Erro', e.response?.data?.message || 'Não foi possível atualizar o post.');
    } finally {
      setSavingEdit(false);
    }
  };

  const confirmDeletePost = (post) => {
    Alert.alert('Apagar Post', 'Tem certeza que deseja apagar este post? Esta ação não pode ser desfeita.', [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Apagar', style: 'destructive', onPress: () => deletePost(post) }
    ]);
  };

  const deletePost = async (post) => {
    try {
      const userToken = await AsyncStorage.getItem('userToken');
      await api.delete(`/posts/${post.id}`, { headers: { Authorization: `Bearer ${userToken}` } });
      Alert.alert('Sucesso', 'Post apagado com sucesso.');
      setPosts(prev => prev.filter(p => p.id !== post.id));
    } catch (e) {
      console.error('Erro ao apagar post:', e.response?.data || e.message);
      Alert.alert('Erro', e.response?.data?.message || 'Não foi possível apagar o post.');
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.mainTitle}>{currentUsername || 'Jinky'}</Text>
        <View style={styles.headerButtons}>
          <TouchableOpacity onPress={() => navigation.navigate('Profile')} style={styles.profileButton}>
            {currentUserProfileUrl ? (
              <Image
                source={{ uri: currentUserProfileUrl.startsWith('http') || currentUserProfileUrl.startsWith('file') ? currentUserProfileUrl : `${baseHost}${currentUserProfileUrl}` }}
                style={styles.headerAvatar}
              />
            ) : (
              <Ionicons name="person-circle-outline" size={30} color="#FFFFFF" />
            )}
          </TouchableOpacity>
          <TouchableOpacity 
            onPress={handleLogout} 
            onPressIn={() => console.log('Botão pressionado!')}
            style={styles.headerActionButton}
            activeOpacity={0.7}
          >
            <Text style={styles.headerActionButtonText}>Sair</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Stories */}
      <StoriesBar posts={posts} />

      {/* Barra de Pesquisa */}
      <View style={styles.searchContainer}>
        <TextInput
          style={styles.searchInput}
          placeholder="Pesquisar posts por título ou conteúdo..."
          value={searchTerm}
          onChangeText={setSearchTerm}
          onSubmitEditing={fetchPosts}
        />
        <TouchableOpacity onPress={fetchPosts} style={styles.searchButton}>
          <Ionicons name="search" size={24} color="#fff" />
        </TouchableOpacity>
      </View>

      {/* FAB Composer */}
      <TouchableOpacity style={styles.fab} onPress={() => setShowComposer(true)}>
        <Ionicons name="add" size={28} color="#FFFFFF" />
      </TouchableOpacity>

      <Modal visible={showComposer} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Novo Post</Text>
              <TouchableOpacity onPress={() => setShowComposer(false)}>
                <Ionicons name="close" size={24} color="#2D1674" />
              </TouchableOpacity>
            </View>
            <TextInput
              style={styles.input}
              placeholder="Título do seu post"
              placeholderTextColor="#AB729F"
              value={newPostTitle}
              onChangeText={setNewPostTitle}
            />
            <TextInput
              style={[styles.input, { height: 100, textAlignVertical: 'top' }]}
              placeholder="O que você quer compartilhar?"
              placeholderTextColor="#AB729F"
              value={newPostContent}
              onChangeText={setNewPostContent}
              multiline
            />
            <TouchableOpacity onPress={pickPostImage} style={styles.imagePickerButton}>
              <Ionicons name="image-outline" size={24} color="#4871E8" />
              <Text style={styles.imagePickerButtonText}>Adicionar Imagem</Text>
            </TouchableOpacity>
            {newPostImageUri && (
              <Image source={{ uri: newPostImageUri }} style={styles.previewImage} />
            )}
            <TouchableOpacity
              style={[styles.primaryButton, isSubmitting && { opacity: 0.7 }]}
              onPress={async () => {
                const ok = await handleCreatePost();
                if (ok) setShowComposer(false);
              }}
              disabled={isSubmitting}
            >
              <Text style={styles.primaryButtonText}>{isSubmitting ? 'Publicando...' : 'Publicar'}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Action Sheet Inline por Post (compatível com web) */}
      {!!actionsPostId && (
        <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0 }} pointerEvents="box-none">
          <View style={styles.modalOverlay} pointerEvents="box-none">
            <View style={styles.modalCard}>
              <Text style={[styles.modalTitle, { marginBottom: 12 }]}>Ações do Post</Text>
              <TouchableOpacity style={styles.actionRow} onPress={() => { const p = posts.find(x => x.id === actionsPostId); setActionsPostId(null); if (p) openEditPostModal(p); }}>
                <Ionicons name="create-outline" size={18} color="#2D1674" />
                <Text style={styles.actionRowText}>Editar</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.actionRow} onPress={() => { const p = posts.find(x => x.id === actionsPostId); setActionsPostId(null); if (p) confirmDeletePost(p); }}>
                <Ionicons name="trash-outline" size={18} color="#E5484D" />
                <Text style={[styles.actionRowText, { color: '#E5484D' }]}>Apagar</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.ghostActionBtn} onPress={() => setActionsPostId(null)}>
                <Ionicons name="close-circle-outline" size={18} color="#2D1674" />
                <Text style={styles.ghostActionBtnText}>Cancelar</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      )}
      {/* Modal de Edição de Post */}
      <Modal visible={!!editPost} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Editar Post</Text>
              <TouchableOpacity onPress={() => setEditPost(null)}>
                <Ionicons name="close" size={24} color="#2D1674" />
              </TouchableOpacity>
            </View>
            <TextInput
              style={styles.input}
              placeholder="Título do seu post"
              placeholderTextColor="#AB729F"
              value={editTitle}
              onChangeText={setEditTitle}
            />
            <TextInput
              style={[styles.input, { height: 100, textAlignVertical: 'top' }]}
              placeholder="O que você quer compartilhar?"
              placeholderTextColor="#AB729F"
              value={editContent}
              onChangeText={setEditContent}
              multiline
            />
            <TouchableOpacity
              style={[styles.primaryButton, savingEdit && { opacity: 0.7 }]}
              onPress={savePostEdit}
              disabled={savingEdit}
            >
              <Text style={styles.primaryButtonText}>{savingEdit ? 'Salvando...' : 'Salvar'}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Lista de Posts */}
      {loadingPosts ? (
        <ActivityIndicator size="large" color="#4871E8" style={{ marginTop: 20 }} />
      ) : (
        <FlatList
          data={posts}
          keyExtractor={(item) => item.id.toString()}
          renderItem={renderPostItem}
          contentContainerStyle={styles.postList}
          ListEmptyComponent={<Text style={styles.noPostsText}>Nenhum post encontrado. Tente ajustar sua pesquisa ou seja o primeiro a postar!</Text>}
        />
      )}
    </View>
  );
};

// StoriesBar componente simples baseado em usuários únicos dos posts
const StoriesBar = ({ posts }) => {
  const baseHost = useMemo(() => (api?.defaults?.baseURL || '').replace('/api', ''), []);
  const stories = useMemo(() => {
    const map = new Map();
    posts.forEach(p => {
      if (!map.has(p.username)) {
        map.set(p.username, {
          username: p.username,
          profile_picture_url: p.profile_picture_url,
        });
      }
    });
    return Array.from(map.values());
  }, [posts]);

  if (!stories.length) return null;

  return (
    <View style={styles.storiesContainer}>
      <FlatList
        data={stories}
        keyExtractor={(item, index) => `${item.username}-${index}`}
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.storiesList}
        renderItem={({ item }) => (
          <View style={styles.storyItem}>
            <View style={styles.storyRing}>
              {item.profile_picture_url ? (
                <Image source={{ uri: `${baseHost}${item.profile_picture_url}` }} style={styles.storyAvatar} />
              ) : (
                <Ionicons name="person" size={22} color="#FFFFFF" />
              )}
            </View>
            <Text style={styles.storyUsername} numberOfLines={1}>{item.username}</Text>
          </View>
        )}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f0f2f5',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingBottom: 15,
    borderBottomWidth: 0,
    backgroundColor: '#2D1674',
  },
  mainTitle: {
    fontSize: 26,
    fontWeight: 'bold',
    color: '#FFFFFF',
  },
  headerButtons: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  profileButton: {
    marginRight: 15,
  },
  headerAvatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#FFFFFF',
  },
  storiesContainer: {
    paddingVertical: 12,
    backgroundColor: '#2D1674',
  },
  storiesList: {
    paddingHorizontal: 12,
  },
  storyItem: {
    alignItems: 'center',
    marginRight: 14,
    width: 70,
  },
  storyRing: {
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: '#B175FF',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 2,
  },
  storyAvatar: {
    width: 50,
    height: 50,
    borderRadius: 25,
    borderWidth: 2,
    borderColor: '#2D1674',
  },
  storyUsername: {
    color: '#FFFFFF',
    marginTop: 6,
    fontSize: 12,
    maxWidth: 70,
    textAlign: 'center',
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderRadius: 8,
    margin: 15,
    paddingHorizontal: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 3,
  },
  searchInput: {
    flex: 1,
    padding: 10,
    fontSize: 16,
  },
  searchButton: {
    backgroundColor: '#4871E8',
    padding: 8,
    borderRadius: 5,
  },
  // removido bloco de criação inline; agora via modal
  input: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 5,
    padding: 10,
    marginBottom: 10,
    backgroundColor: '#f9f9f9',
  },
  imagePickerButton: { // Novo estilo
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#EFE8FF',
    padding: 10,
    borderRadius: 5,
    justifyContent: 'center',
    marginBottom: 10,
  },
  imagePickerButtonText: { // Novo estilo
    marginLeft: 10,
    color: '#4871E8',
    fontWeight: 'bold',
  },
  previewImage: { // Novo estilo
    width: '100%',
    height: 150,
    borderRadius: 8,
    resizeMode: 'cover',
    marginBottom: 10,
  },
  postList: {
    paddingHorizontal: 15,
    paddingBottom: 20,
  },
  postCard: {
    backgroundColor: '#fff',
    padding: 15,
    borderRadius: 10,
    marginBottom: 15,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 3,
  },
  postHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
  },
  postActionsRow: {
    marginLeft: 'auto',
    flexDirection: 'row',
    alignItems: 'center',
  },
  postActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 4,
    marginLeft: 6,
    backgroundColor: '#EFE8FF',
    borderRadius: 6,
  },
  postActionText: {
    marginLeft: 4,
    color: '#4871E8',
    fontWeight: '600',
  },
  moreButton: {
    marginLeft: 'auto',
    padding: 8,
    borderRadius: 16,
  },
  profilePicture: {
    width: 40,
    height: 40,
    borderRadius: 20,
    marginRight: 10,
  },
  profilePicturePlaceholder: {
    marginRight: 10,
  },
  postUsername: {
    fontWeight: 'bold',
    fontSize: 16,
    color: '#555',
  },
  postTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 8,
    color: '#333',
  },
  postContent: {
    fontSize: 15,
    lineHeight: 22,
    color: '#666',
    marginBottom: 10,
  },
  postImage: {
    width: '100%',
    height: 200,
    borderRadius: 8,
    marginTop: 10,
    resizeMode: 'cover',
  },
  postFooter: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#eee',
  },
  interactionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
  },
  interactionText: {
    marginLeft: 5,
    fontSize: 14,
    color: '#2D1674',
  },
  noPostsText: {
    textAlign: 'center',
    marginTop: 50,
    fontSize: 16,
    color: '#777',
  },
  fab: {
    position: 'absolute',
    right: 20,
    bottom: 30,
    backgroundColor: '#4871E8',
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 6,
    zIndex: 999,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'flex-end',
  },
  modalCard: {
    backgroundColor: '#FFFFFF',
    padding: 16,
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#2D1674',
  },
  primaryButton: {
    backgroundColor: '#4871E8',
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: 'center',
  },
  primaryButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: 'bold',
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
  },
  actionRowText: {
    marginLeft: 8,
    color: '#2D1674',
    fontWeight: '600',
  },
  headerActionButton: {
    backgroundColor: '#B175FF',
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 8,
    minHeight: 30,
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 1000,
  },
  headerActionButtonText: {
    color: '#FFFFFF',
    fontWeight: 'bold',
  }
});

export default HomeScreen;