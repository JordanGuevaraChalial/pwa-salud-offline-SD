// geofencing.js - Módulo de alertas de proximidad
const Geofencing = (function() {
  let watchId = null;
  let centrosCercanosNotificados = new Set();
  const RADIO_ALERTA = 500; // metros

  function calcularDistancia(lat1, lon1, lat2, lon2) {
    const R = 6371;
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLon = (lon2 - lon1) * Math.PI / 180;
    const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
              Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
              Math.sin(dLon / 2) * Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
  }

  function iniciarMonitoreo() {
    if (!navigator.geolocation) {
      UI.mostrarToast('⚠️ Tu dispositivo no soporta geolocalización');
      return;
    }
    if (!('Notification' in window)) {
      UI.mostrarToast('⚠️ Tu navegador no soporta notificaciones');
      return;
    }

    if (Notification.permission === 'granted') {
      comenzarMonitoreo();
    } 
    else if (Notification.permission === 'default') {
      UI.mostrarToast('🔔 Solicitando permiso de notificaciones...');
      Notification.requestPermission().then(permiso => {
        if (permiso === 'granted') {
          comenzarMonitoreo();
        } else if (permiso === 'denied') {
          UI.mostrarToast('❌ Notificaciones denegadas. Actívalas en ajustes del navegador.');
        }
      });
    } 
    else {
      UI.mostrarToast('❌ Notificaciones bloqueadas. Actívalas en ajustes del navegador.');
    }
  }

  function comenzarMonitoreo() {
    if (watchId !== null) {
      UI.mostrarToast('El monitoreo ya está activo');
      return;
    }

    watchId = navigator.geolocation.watchPosition(
      async (posicion) => {
        const latUser = posicion.coords.latitude;
        const lonUser = posicion.coords.longitude;
        console.log('[Geofencing] Ubicación:', latUser.toFixed(5), lonUser.toFixed(5));

        try {
          const centros = await DB.obtenerTodosCentros();
          console.log('[Geofencing] Centros cargados:', centros.length);

          centros.forEach(centro => {
            if (!centro.ubicacion) return;
            const distKm = calcularDistancia(latUser, lonUser,
              centro.ubicacion.latitud, centro.ubicacion.longitud);
            const distMetros = distKm * 1000;

            console.log('[Geofencing]', centro.nombreCorto || centro.nombreOficial, 
                        '→', Math.round(distMetros), 'm');

            if (distMetros < RADIO_ALERTA && !centrosCercanosNotificados.has(centro.id)) {
              centrosCercanosNotificados.add(centro.id);
              new Notification('🏥 Centro médico cercano', {
                body: 'Estás a ' + Math.round(distMetros) + 'm de ' + 
                      (centro.nombreCorto || centro.nombreOficial),
                icon: 'assets/icons/icon-192x192.png',
                tag: 'centro-' + centro.id,
                vibrate: [200, 100, 200]
              });
              console.log('[Geofencing] ✅ Notificación enviada');
            }

            if (distMetros > RADIO_ALERTA * 1.5) {
              centrosCercanosNotificados.delete(centro.id);
            }
          });
        } catch (e) {
          console.error('[Geofencing] Error:', e);
        }
      },
      (error) => {
        console.warn('[Geofencing] Error de ubicación:', error.code, error.message);
        UI.mostrarToast('⚠️ No se pudo obtener la ubicación');
      },
      { enableHighAccuracy: true, maximumAge: 10000, timeout: 30000 }
    );

    UI.mostrarToast('✅ Alertas de proximidad activadas');
  }

  function detenerMonitoreo() {
    if (watchId !== null) {
      navigator.geolocation.clearWatch(watchId);
      watchId = null;
      UI.mostrarToast('✅ Alertas de proximidad desactivadas');
    } else {
      UI.mostrarToast('ℹ️ El monitoreo no está activo');
    }
  }

  return { iniciarMonitoreo, detenerMonitoreo };
})();
