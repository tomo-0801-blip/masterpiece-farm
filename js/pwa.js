/* アプリとして使うための設定。自分の置き場所で開いたときだけ働く（Claudeの共有ページでは何もしない）。 */
(() => {
  const local = ['localhost','127.0.0.1'].includes(location.hostname);
  if(window.top !== window || /claude/.test(location.hostname) || !(location.protocol === 'https:' || local)) return;
  if('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});

  const installed = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent), android = /Android/.test(navigator.userAgent);
  let hidden = false; try{ hidden = !!localStorage.getItem('mp-farm-install'); }catch(e){}
  if(installed || hidden || !(ios || android)) return;

  const card = document.createElement('div'); card.id = 'install';
  card.innerHTML = `<img src="icons/icon-192.png" alt="" width="44" height="44"><p><b>ホーム画面に追加できます</b>${
    ios ? 'Safariの「共有」ボタンから「ホーム画面に追加」を選びます' : 'ブラウザのメニューから「ホーム画面に追加」を選びます'}</p><button type="button" aria-label="案内を閉じる">×</button>`;
  card.querySelector('button').onclick = () => { card.remove(); try{ localStorage.setItem('mp-farm-install','1'); }catch(e){} };
  document.body.append(card);
})();
