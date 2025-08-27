import React, { useState, useEffect, useContext } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TextInput,
  ActivityIndicator, Alert, Image, TouchableOpacity, FlatList
} from 'react-native';
import api from '../services/api';
import AuthContext from '../context/AuthContext';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';

const PostDetailScreen = ({ route, navigation }) => {
  const { postId } = route.params;
  const baseHost = (api?.defaults?.baseURL || '').replace('/api', '');
  const { signOut } = useContext(AuthContext);
  const [post, setPost] = useState(null);
  const [comments, setComments] = useState([]);
  const [newCommentContent, setNewCommentContent] = useState('');
  const [loading, setLoading] = useState(true);
  const [isSubmittingComment, setIsSubmittingComment] = useState(false);

  useEffect(() => {
    fetchPostAndComments();
  }, [postId]); // Adicionado postId como dependência para recarregar se o post mudar (ex: navegação entre posts)

  const fetchPostAndComments = async () => {
    setLoading(true);
    try {
      const postResponse = await api.get(`/posts/${postId}`);
      setPost(postResponse.data);

      const commentsResponse = await api.get(`/comments/${postId}`);
      setComments(commentsResponse.data);

    } catch (error) {
      console.error('Erro ao buscar detalhes do post/comentários:', error.response?.data || error.message);
      Alert.alert('Erro', 'Não foi possível carregar os detalhes do post.');
      navigation.goBack();
    } finally {
      setLoading(false);
    }
  };

  const handleCreateComment = async () => {
    if (!newCommentContent.trim()) {
      Alert.alert('Erro', 'O comentário não pode ser vazio.');
      return;
    }

    setIsSubmittingComment(true);
    try {
      const userToken = await AsyncStorage.getItem('userToken');
      if (!userToken) {
        Alert.alert('Erro de Autenticação', 'Você precisa estar logado para comentar.');
        signOut();
        return;
      }

      await api.post(
        `/comments/${postId}`,
        { content: newCommentContent },
        { headers: { Authorization: `Bearer ${userToken}` } }
      );

      Alert.alert('Sucesso', 'Comentário adicionado!');
      setNewCommentContent('');
      fetchPostAndComments();
    } catch (error) {
      console.error('Erro ao criar comentário:', error.response?.data || error.message);
      Alert.alert('Erro ao Comentar', error.response?.data?.message || 'Ocorreu um erro ao adicionar o comentário.');
      if (error.response?.status === 401 || error.response?.status === 403) {
         signOut();
      }
    } finally {
      setIsSubmittingComment(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#4871E8" />
        <Text>Carregando post...</Text>
      </View>
    );
  }

  if (!post) {
    return (
      <View style={styles.loadingContainer}>
        <Text>Post não encontrado.</Text>
      </View>
    );
  }

  const renderCommentItem = ({ item }) => (
    <View style={styles.commentCard}>
      <View style={styles.commentHeader}>
        {item.profile_picture_url ? (
          <Image source={{ uri: `${baseHost}${item.profile_picture_url}` }} style={styles.commentProfilePicture} />
        ) : (
          <Ionicons name="person-circle" size={30} color="#ccc" style={styles.commentProfilePicturePlaceholder} />
        )}
        <Text style={styles.commentUsername}>{item.username}</Text>
        <Text style={styles.commentTimestamp}>
          {new Date(item.created_at).toLocaleString('pt-BR')}
        </Text>
      </View>
      <Text style={styles.commentContent}>{item.content}</Text>
      {item.user_id === post.user_id && (
        <View style={{ flexDirection: 'row', marginLeft: 38, marginTop: 6 }}>
          <TouchableOpacity style={{ flexDirection: 'row', alignItems: 'center', marginRight: 10 }} onPress={() => startEditComment(item)}>
            <Ionicons name="create-outline" size={16} color="#4871E8" />
            <Text style={{ marginLeft: 4, color: '#4871E8', fontWeight: '600' }}>Editar</Text>
          </TouchableOpacity>
          <TouchableOpacity style={{ flexDirection: 'row', alignItems: 'center' }} onPress={() => deleteComment(item)}>
            <Ionicons name="trash-outline" size={16} color="#E5484D" />
            <Text style={{ marginLeft: 4, color: '#E5484D', fontWeight: '600' }}>Excluir</Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );

  const [editingComment, setEditingComment] = useState(null);
  const [editingContent, setEditingContent] = useState('');

  const startEditComment = (comment) => {
    setEditingComment(comment);
    setEditingContent(comment.content);
  };

  const saveEditComment = async () => {
    if (!editingComment) return;
    if (!editingContent.trim()) {
      Alert.alert('Erro', 'O comentário não pode estar vazio.');
      return;
    }
    try {
      const userToken = await AsyncStorage.getItem('userToken');
      await api.put(`/comments/comment/${editingComment.id}`, { content: editingContent }, {
        headers: { Authorization: `Bearer ${userToken}` }
      });
      setEditingComment(null);
      setEditingContent('');
      fetchPostAndComments();
      Alert.alert('Sucesso', 'Comentário atualizado.');
    } catch (e) {
      console.error('Erro ao atualizar comentário:', e.response?.data || e.message);
      Alert.alert('Erro', e.response?.data?.message || 'Não foi possível atualizar o comentário.');
    }
  };

  const deleteComment = async (comment) => {
    try {
      const userToken = await AsyncStorage.getItem('userToken');
      await api.delete(`/comments/comment/${comment.id}`, { headers: { Authorization: `Bearer ${userToken}` } });
      fetchPostAndComments();
      Alert.alert('Sucesso', 'Comentário excluído.');
    } catch (e) {
      console.error('Erro ao excluir comentário:', e.response?.data || e.message);
      Alert.alert('Erro', e.response?.data?.message || 'Não foi possível excluir o comentário.');
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
          <Ionicons name="arrow-back" size={28} color="#FFFFFF" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Detalhes do Post</Text>
        <TouchableOpacity onPress={() => Alert.alert('Opções', 'Mais opções em breve!')} style={{ padding: 5 }}>
          <Ionicons name="ellipsis-horizontal" size={22} color="#FFFFFF" />
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.scrollViewContent}>
        {/* Modal de edição de comentário */}
        {editingComment && (
          <View style={[styles.postDetailCard, { marginTop: 0 }] }>
            <Text style={{ fontWeight: 'bold', color: '#2D1674', marginBottom: 8 }}>Editar comentário</Text>
            <TextInput
              style={[styles.commentInput, { minHeight: 80 }]}
              value={editingContent}
              onChangeText={setEditingContent}
              multiline
            />
            <View style={{ flexDirection: 'row', justifyContent: 'flex-end' }}>
              <TouchableOpacity style={[styles.ghostActionBtn, { marginRight: 8 }]} onPress={() => { setEditingComment(null); setEditingContent(''); }}>
                <Ionicons name="close-circle-outline" size={18} color="#2D1674" />
                <Text style={styles.ghostActionBtnText}>Cancelar</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.actionBtn} onPress={saveEditComment}>
                <Ionicons name="save-outline" size={18} color="#FFFFFF" />
                <Text style={styles.actionBtnText}>Salvar</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}
        {/* Detalhes do Post */}
        <View style={styles.postDetailCard}>
          <View style={styles.postHeader}>
            {post.profile_picture_url ? (
              <Image source={{ uri: `${baseHost}${post.profile_picture_url}` }} style={styles.profilePicture} />
            ) : (
              <Ionicons name="person-circle" size={40} color="#ccc" style={styles.profilePicturePlaceholder} />
            )}
            <Text style={styles.postUsername}>{post.username}</Text>
          </View>
          <Text style={styles.postTitle}>{post.title}</Text>
          <Text style={styles.postContent}>{post.content}</Text>
          {post.image_url && <Image source={{ uri: `${baseHost}${post.image_url}` }} style={styles.postImage} />}
          <View style={styles.postStatsContainer}>
            <View style={styles.statPill}><Ionicons name="heart" size={16} color="#FFFFFF" /><Text style={styles.statPillText}>{post.likes_count}</Text></View>
            <View style={styles.statPill}><Ionicons name="chatbubble-ellipses-outline" size={16} color="#FFFFFF" /><Text style={styles.statPillText}>{post.comments_count}</Text></View>
          </View>
        </View>

        {/* Seção de Comentários */}
        <Text style={styles.commentsTitle}>Comentários</Text>
        <FlatList
          data={comments}
          keyExtractor={(item) => item.id.toString()}
          renderItem={renderCommentItem}
          scrollEnabled={false}
          ListEmptyComponent={<Text style={styles.noCommentsText}>Nenhum comentário ainda. Seja o primeiro!</Text>}
        />

        {/* Campo para Adicionar Comentário */}
        <View style={styles.addCommentContainer}>
          <TextInput
            style={styles.commentInput}
            placeholder="Adicione um comentário..."
            placeholderTextColor="#AB729F"
            value={newCommentContent}
            onChangeText={setNewCommentContent}
            multiline
          />
          <View style={styles.actionBar}>
            <TouchableOpacity style={styles.actionBtn} onPress={handleCreateComment} disabled={isSubmittingComment}>
              <Ionicons name="send" size={18} color="#FFFFFF" />
              <Text style={styles.actionBtnText}>{isSubmittingComment ? 'Enviando...' : 'Enviar'}</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.ghostActionBtn} onPress={() => setNewCommentContent('')} disabled={isSubmittingComment}>
              <Ionicons name="close-circle-outline" size={18} color="#2D1674" />
              <Text style={styles.ghostActionBtnText}>Limpar</Text>
            </TouchableOpacity>
          </View>
        </View>
      </ScrollView>

      <View style={styles.floatActions}>
        <TouchableOpacity style={styles.floatBtn} onPress={() => Alert.alert('Curtir', 'Implementação futura de like direto aqui!')}>
          <Ionicons name="heart-outline" size={22} color="#FFFFFF" />
        </TouchableOpacity>
        <TouchableOpacity style={styles.floatBtn} onPress={() => Alert.alert('Salvar', 'Implementação futura de salvar!')}>
          <Ionicons name="bookmark-outline" size={22} color="#FFFFFF" />
        </TouchableOpacity>
        <TouchableOpacity style={styles.floatBtn} onPress={() => Alert.alert('Compartilhar', 'Compartilhamento em breve!')}>
          <Ionicons name="share-social-outline" size={22} color="#FFFFFF" />
        </TouchableOpacity>
      </View>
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
    paddingTop: 40, // Para iOS SafeArea
  },
  backButton: {
    padding: 5,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#FFFFFF',
  },
  scrollViewContent: {
    paddingBottom: 20, // Espaçamento inferior para a scrollview
  },
  postDetailCard: {
    backgroundColor: '#fff',
    padding: 15,
    borderRadius: 10,
    margin: 15,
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
    fontSize: 20,
    fontWeight: 'bold',
    marginBottom: 8,
    color: '#333',
  },
  postContent: {
    fontSize: 16,
    lineHeight: 24,
    color: '#444',
    marginBottom: 10,
  },
  postImage: {
    width: '100%',
    height: 250,
    borderRadius: 8,
    marginTop: 10,
    resizeMode: 'cover',
  },
  postStatsContainer: {
    flexDirection: 'row',
    marginTop: 10,
    justifyContent: 'flex-start',
  },
  statPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#4871E8',
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 14,
    marginRight: 8,
  },
  statPillText: {
    color: '#FFFFFF',
    marginLeft: 6,
    fontWeight: '600',
  },
  commentsTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    marginHorizontal: 15,
    marginTop: 10,
    marginBottom: 10,
    color: '#2D1674',
  },
  commentCard: {
    backgroundColor: '#EFE8FF',
    padding: 10,
    borderRadius: 8,
    marginHorizontal: 15,
    marginBottom: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 2,
    elevation: 2,
    borderWidth: 1,
    borderColor: '#B175FF',
  },
  commentHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 5,
  },
  commentProfilePicture: {
    width: 30,
    height: 30,
    borderRadius: 15,
    marginRight: 8,
  },
  commentProfilePicturePlaceholder: {
    marginRight: 8,
  },
  commentUsername: {
    fontWeight: 'bold',
    fontSize: 14,
    color: '#555',
    flex: 1, // Para ocupar o espaço restante
  },
  commentTimestamp: {
    fontSize: 12,
    color: '#888',
  },
  commentContent: {
    fontSize: 14,
    color: '#444',
    marginLeft: 38, // Alinha com o conteúdo do post, abaixo da foto/nome
  },
  addCommentContainer: {
    backgroundColor: '#fff',
    padding: 15,
    margin: 15,
    borderRadius: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 3,
    elevation: 5,
  },
  commentInput: {
    borderWidth: 1,
    borderColor: '#B175FF',
    borderRadius: 5,
    padding: 10,
    marginBottom: 10,
    backgroundColor: '#FFFFFF',
    minHeight: 60,
    textAlignVertical: 'top',
  },
});

export default PostDetailScreen;