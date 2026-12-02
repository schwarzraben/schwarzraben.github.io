// Dados compartilhados entre as seções (posts e pautas), com aviso quando mudam.
import { api, emit } from './lib.js';

export const store = { posts: [], ideas: [], research: null, brand: '', defaultBrand: '', loadedIdeas: false };

export async function loadPosts() {
  const { posts } = await api('/api/posts');
  store.posts = posts;
  emit('posts', posts);
  return posts;
}

export async function loadIdeas() {
  const data = await api('/api/ideas');
  store.ideas = data.ideas;
  store.research = data.research;
  store.brand = data.brand;
  store.defaultBrand = data.defaultBrand;
  store.loadedIdeas = true;
  emit('ideas', data.ideas);
  return data;
}
