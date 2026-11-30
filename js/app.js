// ==================== SEED DE EJEMPLO ====================
const postsDeEjemplo = [
    {
        id: 'seed-1',
        autor: 'Ana Martínez',
        tiempo: 'Hace 5 minutos',
        contenido: '¡Logré configurar mi Service Worker con estrategia Cache First! 🚀',
        avatar: 'A'
    },
    {
        id: 'seed-2',
        autor: 'Carlos López',
        tiempo: 'Hace 15 minutos',
        contenido: 'Probando el renderizado dinámico en el cliente para el App Shell de DevConnect.',
        avatar: 'C'
    },
    {
        id: 'seed-3',
        autor: 'PEPE',
        tiempo: 'Hace 22 minutos',
        contenido: 'Probando el renderizado dinámico en el cliente para el App Shell de DevConnect.',
        avatar: 'P'
    }
];

async function sembrarDatosSiVacio() {
    const posts = await obtenerPosts();
    if (posts.length === 0) {
        for (const p of postsDeEjemplo) {
            await guardarPost(p);
        }
    }
}

// ==================== RENDERIZADO ====================
async function cargarYRenderizarPosts() {
    const posts = await obtenerPosts();
    renderizarPosts(posts);
}

function renderizarPosts(posts) {
    const feedContainer = document.getElementById('feed');
    if (!feedContainer) return;

    feedContainer.replaceChildren();

    if (posts.length === 0) {
        const vacio = document.createElement('p');
        vacio.className = 'text-center text-gray-500 py-4';
        vacio.textContent = 'No hay publicaciones locales.';
        feedContainer.appendChild(vacio);
        return;
    }

    posts.forEach(post => {
        const tarjeta = document.createElement('article');
        tarjeta.className = 'bg-white p-4 rounded-lg shadow mb-4 animate-fade-in flex justify-between items-start';

        const wrapper = document.createElement('div');

        // Encabezado con avatar (opcional si existe)
        const encabezado = document.createElement('div');
        encabezado.className = 'flex items-center mb-2';

        if (post.avatar) {
            const avatar = document.createElement('div');
            avatar.className = 'w-10 h-10 rounded-full bg-blue-600 text-white flex items-center justify-center font-bold mr-3';
            avatar.textContent = post.avatar;
            encabezado.appendChild(avatar);
        }

        const datosAutor = document.createElement('div');
        const autor = document.createElement('span');
        autor.className = 'font-bold text-gray-800 text-sm mr-2';
        autor.textContent = post.autor;

        const tiempo = document.createElement('span');
        tiempo.className = 'text-xs text-gray-400';
        const fecha = post.fecha && typeof post.fecha.toDate === 'function'
            ? post.fecha.toDate().toLocaleString()
            : post.fecha;
        tiempo.textContent = post.tiempo || fecha || '';
        datosAutor.append(autor, tiempo);
        encabezado.appendChild(datosAutor);
        wrapper.appendChild(encabezado);

        const contenido = document.createElement('p');
        contenido.className = 'text-gray-700';
        contenido.textContent = post.contenido;
        wrapper.appendChild(contenido);

        // Botón eliminar
        const btnBorrar = document.createElement('button');
        btnBorrar.className = 'text-red-500 hover:text-red-700 text-xs p-1';
        btnBorrar.innerHTML = '<i class="fa-solid fa-trash"></i>';
        btnBorrar.addEventListener('click', () => borrarPostHandler(post));

        tarjeta.append(wrapper, btnBorrar);
        feedContainer.appendChild(tarjeta);
    });
}

async function guardarPostEnFirebase(post) {
    try {
        const docRef = await window.dbFirestore.collection('posts').add({
            autor: post.autor,
            contenido: post.contenido,
            clientId: post.id,
            fecha: window.firebase.firestore.FieldValue.serverTimestamp()
        });
        console.log('[Firestore] Documento guardado con ID:', docRef.id);
        return docRef.id;
    } catch (error) {
        console.error('[Firestore] Error al guardar en la nube:', error);
        throw error;
    }
}

function escucharPostsEnTiempoReal() {
    return window.dbFirestore.collection('posts')
        .orderBy('fecha', 'desc')
        .onSnapshot(snapshot => {
            const postsRemotos = snapshot.docs.map(doc => {
                const post = doc.data();
                return {
                    ...post,
                    id: doc.id,
                    firestoreId: doc.id,
                    avatar: post.autor ? post.autor.charAt(0).toUpperCase() : ''
                };
            });

            obtenerPosts()
                .then(postsLocales => {
                    const idsLocalesRemotos = new Set(
                        postsRemotos.map(post => post.clientId).filter(Boolean)
                    );
                    const postsPendientes = postsLocales.filter(post =>
                        !post.firestoreId && !idsLocalesRemotos.has(post.id)
                    );
                    console.log('[Firestore] Cambio detectado. Actualizando feed...');
                    renderizarPosts([...postsRemotos, ...postsPendientes]);
                })
                .catch(error => {
                    console.error('[IndexedDB] No se pudieron cargar publicaciones locales:', error);
                    renderizarPosts(postsRemotos);
                });
        }, error => {
            console.warn('[Firestore] Error en snapshot listener:', error);
        });
}

async function sincronizarPostEnNube(post, formulario, mensajeError) {
    let firestoreId;
    try {
        firestoreId = await guardarPostEnFirebase(post);
    } catch (error) {
        console.warn('[Firestore] La publicación quedó guardada localmente y no se sincronizó:', error);
        mensajeError.textContent = 'Se guardó en este dispositivo, pero no se pudo sincronizar con la nube.';
        mensajeError.classList.remove('hidden');
        formulario.classList.remove('hidden');
        return;
    }

    try {
        await guardarPost({ ...post, firestoreId });
    } catch (error) {
        console.error('[IndexedDB] No se pudo actualizar la referencia de la publicación en la copia local:', error);
        mensajeError.textContent = 'Se guardó en la nube, pero no se pudo actualizar la copia local.';
        mensajeError.classList.remove('hidden');
        formulario.classList.remove('hidden');
    }
}

// ==================== HANDLERS ====================
async function borrarPostHandler(post) {
    try {
        if (post.firestoreId) {
            await window.dbFirestore.collection('posts').doc(post.firestoreId).delete();
            const postsLocales = await obtenerPosts();
            for (const postLocal of postsLocales) {
                if (postLocal.firestoreId === post.firestoreId) {
                    await eliminarPost(postLocal.id);
                }
            }
        } else {
            await eliminarPost(post.id);
        }
        await cargarYRenderizarPosts();
    } catch (error) {
        console.error('Error al eliminar la publicación:', error);
        alert('No se pudo eliminar la publicación. Inténtalo de nuevo.');
    }
}

// ==================== INICIALIZACIÓN ====================
document.addEventListener('DOMContentLoaded', async () => {
    const formulario = document.getElementById('form-post');
    const entradaNombre = document.getElementById('input-nombre');
    const entrada = document.getElementById('input-contenido');
    const mensajeError = document.getElementById('form-error');
    const botonNuevoPost = document.getElementById('btn-nuevo-post');
    const botonCancelarPost = document.getElementById('btn-cancelar-post');

    try {
        await sembrarDatosSiVacio();
        await cargarYRenderizarPosts();
    } catch (error) {
        console.error('Error al inicializar las publicaciones:', error);
        mostrarErrorCarga('No se pudieron cargar las publicaciones locales.');
    }

    escucharPostsEnTiempoReal();

    botonNuevoPost.addEventListener('click', () => {
        formulario.classList.toggle('hidden');
        if (!formulario.classList.contains('hidden')) entradaNombre.focus();
    });

    botonCancelarPost.addEventListener('click', () => {
        formulario.reset();
        mensajeError.classList.add('hidden');
        formulario.classList.add('hidden');
    });

    formulario.addEventListener('submit', async event => {
        event.preventDefault();
        const nombre = entradaNombre.value.trim();
        const contenido = entrada.value.trim();
        if (!nombre || !contenido) return;

        const nuevoPost = {
            id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
            autor: nombre,
            avatar: nombre.charAt(0).toUpperCase(),
            contenido,
            tiempo: new Date().toLocaleTimeString()
        };

        try {
            await guardarPost(nuevoPost);
            formulario.reset();
            mensajeError.classList.add('hidden');
            formulario.classList.add('hidden');
            await cargarYRenderizarPosts();
            sincronizarPostEnNube(nuevoPost, formulario, mensajeError);
        } catch (error) {
            console.error('Error al guardar la publicación:', error);
            mensajeError.textContent = 'No se pudo guardar la publicación. Inténtalo de nuevo.';
            mensajeError.classList.remove('hidden');
        }
    });

    const btnSync = document.getElementById('btn-sync');
    if (btnSync) {
        btnSync.addEventListener('click', () => {
            alert('Pronto aquí implementaremos la sincronización con Background Sync.');
        });
    }
});

function mostrarErrorCarga(mensaje) {
    const feedContainer = document.getElementById('feed');
    if (!feedContainer) return;

    const aviso = document.createElement('p');
    aviso.className = 'text-center text-red-600 py-4';
    aviso.textContent = mensaje;
    feedContainer.replaceChildren(aviso);
}

// ==================== SERVICE WORKER (una sola vez) ====================
if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
        navigator.serviceWorker.register('/sw.js')
            .then(registro => {
                console.log('¡Éxito! Service Worker registrado correctamente.', registro);
            })
            .catch(error => {
                console.warn('Error al registrar el Service Worker:', error);
            });
    });
} else {
    console.error('Este navegador no soporta Service Workers.');
}

console.log('App Shell de DevConnect inicializado correctamente.');