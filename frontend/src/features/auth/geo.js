/**
 * 로그인 시 접속 위치(GPS) 조회 (기존 login.html 의 getGeo 와 동일 규칙)
 * - 거부·실패해도 로그인은 진행해야 하므로 reject 하지 않고 상태 문자열만 돌려준다.
 * @returns {Promise<{ latitude?: number, longitude?: number, accuracy?: number, gpsStatus: string }>}
 */
export function getGeo() {
  return new Promise(function (resolve) {
    if (!navigator.geolocation) {
      resolve({ gpsStatus: '미지원' });
      return;
    }
    let done = false;
    const timer = setTimeout(function () {
      if (!done) { done = true; resolve({ gpsStatus: '타임아웃' }); }
    }, 4000);

    navigator.geolocation.getCurrentPosition(
      function (pos) {
        if (done) return;
        done = true;
        clearTimeout(timer);
        resolve({
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
          accuracy: pos.coords.accuracy,
          gpsStatus: 'OK'
        });
      },
      function (err) {
        if (done) return;
        done = true;
        clearTimeout(timer);
        let status = '거부/실패';
        if (err && err.code === 1) status = '권한거부';
        if (err && err.code === 2) status = '위치불가';
        if (err && err.code === 3) status = '타임아웃';
        resolve({ gpsStatus: status });
      },
      { enableHighAccuracy: false, timeout: 3500, maximumAge: 60000 }
    );
  });
}
