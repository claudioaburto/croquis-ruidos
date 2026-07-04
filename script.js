let map, geocoder, autocompleteInfractor, autocompleteDenunciante;
let markerInfractor, markerDenunciante, line;
let posInfractor = null;
let posDenunciante = null;
const GOOGLE_API_KEY = 'TU_API_KEY_AQUI';

function initGoogle() {
  geocoder = new google.maps.Geocoder();
  const centro = { lat: -33.401, lng: -70.548 };
  map = new google.maps.Map(document.getElementById('map'), {
    center: centro,
    zoom: 15,
    mapTypeId: 'roadmap'
  });

  autocompleteInfractor = new google.maps.places.Autocomplete(document.getElementById('direccionInfractor'), {
    componentRestrictions: { country: 'cl' }
  });
  autocompleteDenunciante = new google.maps.places.Autocomplete(document.getElementById('direccionDenunciante'), {
    componentRestrictions: { country: 'cl' }
  });
}

function val(id) {
  return document.getElementById(id).value.trim();
}

function setText(id, text) {
  document.getElementById(id).textContent = text || '';
}

function setEstado(text) {
  document.getElementById('estadoMapa').textContent = text;
}

function geocodeAddress(address) {
  return new Promise((resolve, reject) => {
    if (!address) reject('Debe ingresar una dirección.');
    geocoder.geocode({ address }, (results, status) => {
      if (status === 'OK' && results[0]) resolve(results[0].geometry.location);
      else reject('No se pudo ubicar: ' + address);
    });
  });
}

async function ubicar(tipo) {
  try {
    const esInfractor = tipo === 'infractor';
    const address = esInfractor ? val('direccionInfractor') : val('direccionDenunciante');
    const position = await geocodeAddress(address);

    if (esInfractor) {
      posInfractor = position;
      if (markerInfractor) markerInfractor.setMap(null);
      markerInfractor = new google.maps.Marker({ position, map, label: 'R', title: 'Infractor' });
      setEstado('Ubicación del infractor cargada.');
    } else {
      posDenunciante = position;
      if (markerDenunciante) markerDenunciante.setMap(null);
      markerDenunciante = new google.maps.Marker({ position, map, label: 'D', title: 'Denunciante' });
      setEstado('Ubicación del denunciante cargada.');
    }

    enlazarUbicaciones();
  } catch (e) {
    alert(e);
  }
}

function enlazarUbicaciones() {
  if (line) line.setMap(null);

  const bounds = new google.maps.LatLngBounds();
  if (posInfractor) bounds.extend(posInfractor);
  if (posDenunciante) bounds.extend(posDenunciante);

  if (posInfractor && posDenunciante) {
    line = new google.maps.Polyline({
      path: [posInfractor, posDenunciante],
      geodesic: true,
      strokeWeight: 3,
      strokeColor: '#c62828',
      map
    });
    map.fitBounds(bounds, 70);
    const distancia = google.maps.geometry
      ? google.maps.geometry.spherical.computeDistanceBetween(posInfractor, posDenunciante)
      : null;
    setEstado(distancia ? `Ubicaciones enlazadas. Distancia aproximada: ${Math.round(distancia)} metros.` : 'Ubicaciones enlazadas.');
  } else if (posInfractor || posDenunciante) {
    map.fitBounds(bounds, 70);
  }
}

function llenarDocumento() {
  setText('outInspector', val('inspector'));
  setText('outInfractor', val('infractor'));
  setText('outRutInfractor', val('rutInfractor'));
  setText('outDireccionInfractor', val('direccionInfractor'));
  setText('outNumeroInfraccion', val('numeroInfraccion'));
  setText('outDenunciante', val('denunciante'));
  setText('outRutDenunciante', val('rutDenunciante'));
  setText('outDireccionDenunciante', val('direccionDenunciante'));
}

async function asegurarUbicaciones() {
  if (!val('direccionInfractor') || !val('direccionDenunciante')) {
    throw 'Debe ingresar la dirección del infractor y la dirección del denunciante.';
  }
  if (!posInfractor) posInfractor = await geocodeAddress(val('direccionInfractor'));
  if (!posDenunciante) posDenunciante = await geocodeAddress(val('direccionDenunciante'));
}

function crearStaticMapUrl() {
  const inf = `${posInfractor.lat()},${posInfractor.lng()}`;
  const den = `${posDenunciante.lat()},${posDenunciante.lng()}`;
  const params = new URLSearchParams({
    size: '900x480',
    scale: '2',
    maptype: 'roadmap',
    language: 'es',
    key: GOOGLE_API_KEY
  });
  params.append('markers', `color:red|label:R|${inf}`);
  params.append('markers', `color:blue|label:D|${den}`);
  params.append('path', `color:0xc62828ff|weight:4|${inf}|${den}`);
  params.append('visible', `${inf}|${den}`);
  return `https://maps.googleapis.com/maps/api/staticmap?${params.toString()}`;
}

async function descargarPDF() {
  try {
    await asegurarUbicaciones();
    llenarDocumento();
    enlazarUbicaciones();
    document.getElementById('staticMap').src = crearStaticMapUrl();

    await new Promise(resolve => {
      const img = document.getElementById('staticMap');
      if (img.complete) resolve();
      img.onload = resolve;
      img.onerror = resolve;
      setTimeout(resolve, 2500);
    });

    const elemento = document.getElementById('documento');
    const opt = {
      margin: 0,
      filename: 'croquis-ruidos-molestos.pdf',
      image: { type: 'jpeg', quality: 0.98 },
      html2canvas: { scale: 2, useCORS: true },
      jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' }
    };
    html2pdf().set(opt).from(elemento).save();
  } catch (e) {
    alert(e);
  }
}

document.getElementById('btnUbicarInfractor').addEventListener('click', () => ubicar('infractor'));
document.getElementById('btnUbicarDenunciante').addEventListener('click', () => ubicar('denunciante'));
document.getElementById('btnPDF').addEventListener('click', descargarPDF);
