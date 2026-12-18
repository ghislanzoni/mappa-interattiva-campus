// ==========================================
// 1. INIZIALIZZAZIONE E CARICAMENTO DATI
// ==========================================

document.addEventListener("DOMContentLoaded", () => {
  caricaMappaSVG();
  caricaLocaliJSON();
});

async function caricaMappaSVG() {
  try {
    const risposta = await fetch("mappa.svg");
    document.getElementById("mappa-container").innerHTML = await risposta.text();
  } catch (errore) {
    console.error("Errore nel caricamento della mappa SVG:", errore);
  }
}

async function caricaLocaliJSON() {
  try {
    const risposta = await fetch("locali.json");
    const locali = await risposta.json();

    const selectDa = document.getElementById("select-da");
    const selectA = document.getElementById("select-a");

    locali.forEach(l => {
      selectDa.innerHTML += `<option value="${l.id}">${l.nome}</option>`;
      selectA.innerHTML += `<option value="${l.id}">${l.nome}</option>`;
    });
  } catch (errore) {
    console.error("Errore nel caricamento dei locali JSON:", errore);
  }
}

// ==========================================
// 2. INTERAZIONE UTENTE E EVIDENZIAZIONE
// ==========================================

// Funzione invocata cliccando direttamente un edificio sulla mappa SVG
function selezionaDaMappa(idEdificio) {
  const selectDa = document.getElementById("select-da");
  const selectA = document.getElementById("select-a");

  // Se la partenza è vuota (o entrambi sono già selezionati), imposta la partenza
  if (!selectDa.value || (selectDa.value && selectA.value)) {
    selectDa.value = idEdificio;
    selectA.value = "";
  } else if (selectDa.value !== idEdificio) {
    // Altrimenti imposta la destinazione
    selectA.value = idEdificio;
  }

  aggiornaEvidenziazione();
}

// Aggiorna le classi CSS degli edifici selezionati e avvia il calcolo del percorso
async function aggiornaEvidenziazione() {
  rimuoviSelezioniPrecedenti();

  const idPartenza = document.getElementById("select-da").value;
  const idDestinazione = document.getElementById("select-a").value;

  if (idPartenza) {
    document.getElementById(idPartenza)?.classList.add("attivo-partenza");
  }
  if (idDestinazione) {
    document.getElementById(idDestinazione)?.classList.add("attivo-destinazione");
  }

  // Calcolo e tracciamento del percorso con Dijkstra
  if (idPartenza && idDestinazione) {
    try {
      const risposta = await fetch("grafo.json");
      const grafo = await risposta.json();

      const percorsoNodi = calcolaDijkstra(grafo, idPartenza, idDestinazione);

      if (percorsoNodi.length > 0) {
        disegnaPercorsoAnimato(percorsoNodi);
      }
    } catch (errore) {
      console.error("Errore nel calcolo del percorso:", errore);
    }
  }
}

function rimuoviSelezioniPrecedenti() {
  document.querySelectorAll(".attivo-destinazione, .attivo-partenza").forEach(el => {
    el.classList.remove("attivo-destinazione", "attivo-partenza");
  });
  document.querySelector("#layer-percorso-dinamico")?.remove();
}

// ==========================================
// 3. ALGORITMO DI DIJKSTRA
// ==========================================

function calcolaDijkstra(grafo, inizio, fine) {
  const distanze = {};
  const precedenti = {};
  const nonVisitati = new Set(Object.keys(grafo));

  for (const nodo of nonVisitati) {
    distanze[nodo] = Infinity;
    precedenti[nodo] = null;
  }
  distanze[inizio] = 0;

  while (nonVisitati.size > 0) {
    let nodoCorrente = null;
    for (const nodo of nonVisitati) {
      if (nodoCorrente === null || distanze[nodo] < distanze[nodoCorrente]) {
        nodoCorrente = nodo;
      }
    }

    if (nodoCorrente === fine || distanze[nodoCorrente] === Infinity) break;

    nonVisitati.delete(nodoCorrente);

    const vicini = grafo[nodoCorrente] || {};
    for (const [vicino, peso] of Object.entries(vicini)) {
      if (nonVisitati.has(vicino)) {
        const nuovaDistanza = distanze[nodoCorrente] + peso;
        if (nuovaDistanza < distanze[vicino]) {
          distanze[vicino] = nuovaDistanza;
          precedenti[vicino] = nodoCorrente;
        }
      }
    }
  }

  const percorso = [];
  let attuale = fine;
  while (attuale) {
    percorso.unshift(attuale);
    attuale = precedenti[attuale];
  }

  return percorso[0] === inizio ? percorso : [];
}

// ==========================================
// 4. DISEGNO DEL PERCORSO NELL'SVG
// ==========================================

function ottieniCoordinateNodo(idNodo) {
  const elemento = document.getElementById(idNodo);
  if (!elemento) return null;

  if (elemento.tagName.toLowerCase() === "circle") {
    return `${elemento.getAttribute("cx")},${elemento.getAttribute("cy")}`;
  }

  const rect = elemento.querySelector("rect") || elemento;
  const x = parseFloat(rect.getAttribute("x")) + parseFloat(rect.getAttribute("width")) / 2;
  const y = parseFloat(rect.getAttribute("y")) + parseFloat(rect.getAttribute("height")) / 2;

  return `${x},${y}`;
}

function disegnaPercorsoAnimato(nodi) {
  const svgRoot = document.querySelector("#mappa-container svg");
  if (!svgRoot) return;

  const puntiStringa = nodi
    .map(id => ottieniCoordinateNodo(id))
    .filter(Boolean)
    .join(" ");

  if (puntiStringa) {
    const gDinamico = document.createElementNS("http://www.w3.org/2000/svg", "g");
    gDinamico.id = "layer-percorso-dinamico";

    const polyline = document.createElementNS("http://www.w3.org/2000/svg", "polyline");
    polyline.setAttribute("points", puntiStringa);
    polyline.setAttribute("class", "percorso-animato");

    gDinamico.appendChild(polyline);

    // Inserisce il percorso dinamico esattamente prima del layer edifici
    const layerEdifici = svgRoot.querySelector("#layer-edifici");
    if (layerEdifici) {
      svgRoot.insertBefore(gDinamico, layerEdifici);
    } else {
      svgRoot.appendChild(gDinamico);
    }
  }
}

if ('serviceWorker' in navigator) {
  window.addEventListener('load', async () => {
    try {
      await navigator.serviceWorker.register('./sw.js', { scope: './' });
    } catch (errore) {
      console.error('Registrazione Service Worker fallita:', errore);
    }
  });
}