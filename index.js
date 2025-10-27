import { initializeApp } from "https://www.gstatic.com/firebasejs/11.0.1/firebase-app.js";
import { getAuth, createUserWithEmailAndPassword, signInWithEmailAndPassword, signOut } from "https://www.gstatic.com/firebasejs/11.0.1/firebase-auth.js";
import { getFirestore, collection, addDoc, doc, setDoc, onSnapshot, serverTimestamp, runTransaction, updateDoc, getDoc } from "https://www.gstatic.com/firebasejs/11.0.1/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyDe18vyf2dUcc_PHDJRyFKXH9gr4dMMGqk",
  authDomain: "juego-mesa-cloud-f4914.firebaseapp.com",
  projectId: "juego-mesa-cloud-f4914",
  storageBucket: "juego-mesa-cloud-f4914.appspot.com",
  messagingSenderId: "549637113333",
  appId: "1:549637113333:web:3719176c7a04bbd14b0cbc",
  measurementId: "G-5NQL5GXYKC"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

const mensaje = document.getElementById("mensaje");
const email = document.getElementById("email");
const password = document.getElementById("password");
const btnRegister = document.getElementById("btnRegister");
const btnLogin = document.getElementById("btnLogin");
const btnLogout = document.getElementById("btnLogout");
const btnCrearPartida = document.getElementById("btnCrearPartida");
const btnUnirsePartida = document.getElementById("btnUnirsePartida");
const codigoPartida = document.getElementById("codigoPartida");

const infoPartida = document.getElementById("infoPartida");
const pidInput = document.getElementById("pid");
const pestado = document.getElementById("pestado");
const pturno = document.getElementById("pturno");
const px = document.getElementById("px");
const po = document.getElementById("po");
const pganador = document.getElementById("pganador");
const pganadorDisplay = document.getElementById("pganadorDisplay");
const btnCopiar = document.getElementById("btnCopiar");
const btnReiniciar = document.getElementById("btnReiniciar");
const celdas = document.querySelectorAll(".celda");

let partidaRef = null;
let unsubPartida = null;
let simbolo = null; // "X" o "O"

function requireUser() {
  if (!auth.currentUser) {
    mensaje.textContent = "⚠ Debes iniciar sesión.";
    return false;
  }
  return true;
}
// Registro
btnRegister.addEventListener("click", async () => {
  try {
    const cred = await createUserWithEmailAndPassword(auth, email.value, password.value);
    await setDoc(doc(db, "usuarios", cred.user.uid), {
      correo: cred.user.email,
      fechaRegistro: serverTimestamp(),
      puntaje: 0,
    });
    mensaje.textContent = "✅ Usuario registrado.";
  } catch (e) {
    mensaje.textContent = "❌ " + e.message;
  }
});
// Login
btnLogin.addEventListener("click", async () => {
  try {
    await signInWithEmailAndPassword(auth, email.value, password.value);
    mensaje.textContent = "✅ Sesión iniciada.";
  } catch (e) {
    mensaje.textContent = "❌ " + e.message;
  }
});
// Logout
btnLogout.addEventListener("click", async () => {
  try {
    await signOut(auth);
    mensaje.textContent = "👋 Sesión cerrada.";
    if (unsubPartida) {
      unsubPartida();
      unsubPartida = null;
    }
    infoPartida.style.display = "none";
    pganadorDisplay.textContent = "—";
  } catch (e) {
    mensaje.textContent = "❌ " + e.message;
  }
});
// Crear partida
btnCrearPartida.addEventListener("click", async () => {
  if (!requireUser()) return;
  try {
    const user = auth.currentUser;
    const docRef = await addDoc(collection(db, "partidas"), {
      creadoEn: serverTimestamp(),
      estado: "waiting",
      turno: "X",
      tablero: ["", "", "", "", "", "", "", "", ""],
      jugadores: {
        X: { uid: user.uid, email: user.email },
        O: { uid: null, email: null },
      },
      ganador: null,
    });
    simbolo = "X";
    mensaje.textContent = "🆕 Partida creada. Comparte el ID.";
    activarPartida(docRef.id);
  } catch (e) {
    mensaje.textContent = "❌ " + e.message;
  }
});
// Unirse a partida
btnUnirsePartida.addEventListener("click", async () => {
  if (!requireUser()) return;
  const id = (codigoPartida.value || "").trim();
  if (!id) {
    mensaje.textContent = "⚠ Ingresa un ID de partida.";
    return;
  }
  try {
    const dref = doc(db, "partidas", id);
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(dref);
      if (!snap.exists()) throw new Error("La partida no existe.");
      const data = snap.data();
      if (data.estado !== "waiting") throw new Error("La partida no está esperando jugadores.");
      if (data.jugadores?.O?.uid) throw new Error("La partida ya tiene jugador O.");
      tx.update(dref, {
        "jugadores.O": { uid: auth.currentUser.uid, email: auth.currentUser.email },
        estado: "playing",
      });
    });
    simbolo = "O";
    mensaje.textContent = "✅ Te uniste como O.";
    activarPartida(id);
  } catch (e) {
    mensaje.textContent = "❌ " + e.message;
  }
});
// Activar partida y escuchar cambios
function activarPartida(id) {
  if (unsubPartida) {
    unsubPartida();
    unsubPartida = null;
  }
  partidaRef = doc(db, "partidas", id);
  unsubPartida = onSnapshot(partidaRef, (snap) => {
    if (!snap.exists()) {
      infoPartida.style.display = "none";
      mensaje.textContent = "⚠ La partida fue borrada.";
      pganadorDisplay.textContent = "—";
      return;
    }
    const p = snap.data();
    infoPartida.style.display = "block";
    pidInput.value = snap.id;
    pestado.textContent = p.estado || "-";
    pturno.textContent = p.turno || "-";
    px.textContent = p.jugadores?.X?.email || "libre";
    po.textContent = p.jugadores?.O?.email || "libre";
    // Mostrar ganador o empate
    if (p.ganador) {
      const gan = p.ganador === "empate" ? "EMPATE" : (p.jugadores?.[p.ganador]?.email || p.ganador);
      pganador.textContent = gan;
      pganadorDisplay.textContent = gan;
    } else {
      pganador.textContent = "—";
      pganadorDisplay.textContent = "—";
    }
    celdas.forEach((celda, i) => {
      celda.textContent = p.tablero[i] || "";
      celda.classList.remove("x", "o");
      if (p.tablero[i] === "X") celda.classList.add("x");
      if (p.tablero[i] === "O") celda.classList.add("o");
    });
  });
}
// Manejar clicks en celdas
celdas.forEach((celda) => {
  celda.addEventListener("click", async () => {
    if (!partidaRef || !simbolo) return;
    const pos = parseInt(celda.dataset.pos);
    const snap = await getDoc(partidaRef);
    if (!snap.exists()) return;
    const data = snap.data();
    if (data.estado !== "playing") return;
    if (data.turno !== simbolo) return;
    if (data.tablero[pos] !== "") return;
    const nuevoTablero = [...data.tablero];
    nuevoTablero[pos] = simbolo;
    // Revisar ganador o empate
    const ganador = verificarGanador(nuevoTablero);
    const empate = !ganador && nuevoTablero.every(c => c !== "");
    await updateDoc(partidaRef, {
      tablero: nuevoTablero,
      turno: simbolo === "X" ? "O" : "X",
      estado: ganador || empate ? "finalizado" : "playing",
      ganador: ganador ? ganador : empate ? "empate" : null,
    });
  });
});
// Función para detectar ganador
function verificarGanador(tablero) {
  const lineas = [
    [0,1,2],[3,4,5],[6,7,8],
    [0,3,6],[1,4,7],[2,5,8],
    [0,4,8],[2,4,6]
  ];
  for (const [a,b,c] of lineas) {
    if (tablero[a] && tablero[a] === tablero[b] && tablero[a] === tablero[c]) {
      return tablero[a];
    }
  }
  return null;
}
// Copiar ID
btnCopiar.addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(pidInput.value);
    mensaje.textContent = "📋 ID copiado al portapapeles.";
  } catch {
    mensaje.textContent = "❌ No se pudo copiar.";
  }
});
// Reiniciar partida - botón debajo del tablero
btnReiniciar.addEventListener("click", async () => {
  if (!partidaRef) {
    mensaje.textContent = "⚠ No hay partida activa.";
    pganadorDisplay.textContent = "—";
    return;
  }
  try {
    const snap = await getDoc(partidaRef);
    if (!snap.exists()) return;
    const data = snap.data();
    if (data.estado !== "finalizado") {
      mensaje.textContent = "⚠ Solo puedes reiniciar cuando la partida terminó.";
      return;
    }
    await updateDoc(partidaRef, {
      tablero: ["", "", "", "", "", "", "", "", ""],
      turno: "X",
      estado: "playing",
      ganador: null,
    });
    mensaje.textContent = "🔄 Se reinició la partida.";
    pganadorDisplay.textContent = "—";
  } catch (e) {
    mensaje.textContent = "❌ Error al reiniciar: " + e.message;
  }
});