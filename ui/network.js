"use strict";
const activeAddress = window.lumaAddress || "";
let route = activeAddress.split("://")[0] || "system",
  checkSerial = 0,
  failedStream = false;
function netIssue(issue) {
  document.body.classList.toggle("netIssue", issue);
  $("options").title = issue
    ? "Проблема с SoundCloud · Настройки → Сеть"
    : "Настройки и подключение";
}
function networkPane(open) {
  $("network").hidden = !open;
  $("soundSettings").hidden = open;
  $("netTab").setAttribute("aria-pressed", open);
  $("netTab").textContent = open ? "Назад" : "Сеть";
  $("optionsTitle").textContent = open ? "Сеть" : "Настройки";
}
function address() {
  if (route === "system") return "";
  return (
    route +
    "://" +
    $("proxyHost").value.trim() +
    ":" +
    $("proxyPort").value.trim()
  );
}
function updateRoute() {
  ++checkSerial;
  const system = route === "system",
    changed = address() !== activeAddress;
  for (const b of $("routes").children)
    b.setAttribute("aria-pressed", b.dataset.route === route);
  $("endpoint").hidden = system;
  $("routeHint").textContent = system
    ? "Для VPN, который работает во всей Windows. Включи его и нажми «Переподключиться». Расширение браузера на Luneko не действует."
    : "Укажи адрес и порт своего прокси без пароля. Для локального прокси возьми их из настроек VPN. Подключение изменится только в Luneko.";
  $("checks").hidden = $("reconnect").hidden = changed;
  $("netMessage").textContent = changed
    ? "После сохранения Luneko перезапустится. Воспроизведение остановится."
    : "Проверка откроет тестовый трек без звука.";
  $("netAction").disabled = false;
  $("netAction").textContent = changed
    ? "Сохранить и перезапустить"
    : "Проверить подключение";
  for (const el of [$("metaCheck"), $("widgetCheck"), $("artCheck")]) {
    el.textContent = "—";
    delete el.dataset.ok;
  }
}
function initNetwork() {
  if (activeAddress) {
    const value = activeAddress.split("://")[1],
      colon = value.lastIndexOf(":");
    $("proxyHost").value = value.slice(0, colon);
    $("proxyPort").value = value.slice(colon + 1);
  }
  $("netTab").onclick = () => networkPane($("network").hidden);
  $("proxyHost").oninput = $("proxyPort").oninput = updateRoute;
  $("proxyHost").onpaste = (e) => {
    const v = e.clipboardData
      .getData("text")
      .trim()
      .match(
        /^(?:(http|socks5):\/\/)?([a-z0-9.-]+|\[[0-9a-f:]+\]):(\d{1,5})\/?$/i,
      );
    if (!v) return;
    e.preventDefault();
    if (v[1]) route = v[1].toLowerCase();
    $("proxyHost").value = v[2];
    $("proxyPort").value = v[3];
    updateRoute();
  };
  for (const b of $("routes").children)
    b.onclick = () => {
      route = b.dataset.route;
      updateRoute();
    };
  $("netAction").onclick = () => {
    if (address() === activeAddress) return checkNetwork();
    const host = $("proxyHost").value.trim(),
      port = $("proxyPort").value.trim();
    if (
      route !== "system" &&
      (!/^([a-z0-9.-]+|\[[0-9a-f:]+\])$/i.test(host) ||
        !/^\d+$/.test(port) ||
        Number(port) < 1 ||
        Number(port) > 65535)
    ) {
      $("netMessage").textContent =
        "Укажи имя сервера или IP и порт от 1 до 65535. Логин и пароль не поддерживаются.";
      return;
    }
    if (!window.ipc) return networkSaveFailed();
    save();
    $("netAction").disabled = true;
    $("netMessage").textContent = "Перезапускаем Luneko…";
    window.ipc.postMessage("connection:" + address());
  };
  $("reconnect").onclick = reconnect;
  updateRoute();
  window.addEventListener("online", () => {
    if (
      document.body.classList.contains("netIssue") &&
      !playing &&
      !waiting &&
      $("settings").hidden
    )
      reconnect(false);
  });
}
function networkSaveFailed() {
  $("netAction").disabled = false;
  $("netMessage").textContent =
    "Не удалось применить настройки. Проверь адрес и порт прокси.";
}
async function testWidget() {
  const target = document.createElement("div");
  target.style.cssText = "position:fixed;left:-2000px;width:400px;top:0";
  try {
    await api();
    document.body.append(target);
    return await new Promise((resolve) => {
      const w = SC.Widget(
        frame("https://api.soundcloud.com/tracks/341471474", target),
      );
      const timer = setTimeout(() => resolve(false), 10500);
      function end(ok) {
        clearTimeout(timer);
        resolve(ok);
      }
      w.bind(SC.Widget.Events.READY, () =>
        w.getCurrentSound((s) => end(!!s?.id)),
      );
      w.bind(SC.Widget.Events.ERROR, () => end(false));
    });
  } catch {
    return false;
  } finally {
    target.remove();
  }
}
async function checkNetwork() {
  const token = ++checkSerial;
  $("netAction").disabled = true;
  $("netMessage").textContent = "Проверяем доступ к SoundCloud…";
  const run = async (id, promise) => {
    const el = $(id);
    delete el.dataset.ok;
    el.textContent = "Проверяем…";
    const start=performance.now();
    const ok = await promise.catch(() => false);
    if (token === checkSerial) {
      el.textContent = ok ? "Доступен" : "Нет ответа";
      el.dataset.ok = ok;
      if(ok)el.textContent="✓ "+Math.round(performance.now()-start)+" мс";
    }
    return ok;
  };
  const data=oembed("https://soundcloud.com/odesza/a-moment-apart",true);
  const [meta, widgetOk,artOk] = await Promise.all([
    run(
      "metaCheck",
      data.then(
        (m) => !!m?.html,
      ),
    ),
    run("widgetCheck", testWidget()),
    run("artCheck",data.then(m=>new Promise(resolve=>{
      if(!/^https:\/\/[\w.-]+\.sndcdn\.com\//i.test(m?.thumbnail_url||""))return resolve(null)
      const image=new Image(),timer=setTimeout(()=>resolve(false),6500)
      image.onload=()=>{clearTimeout(timer);resolve(true)}
      image.onerror=()=>{clearTimeout(timer);resolve(false)}
      image.src=m.thumbnail_url
    }))),
  ]);
  if (token !== checkSerial) return;
  $("netAction").disabled = false;
  if(artOk===null)$("artCheck").textContent="Нет данных"
  netIssue(!meta || !widgetOk || failedStream);
  $("netMessage").textContent =
    meta && widgetOk
      ? (artOk===false?"Обложка не загрузилась. Проверь доступ к sndcdn.com.":failedStream?"Подключение работает, но последний трек не загрузился. Попробуй другую запись.":"Виджет и данные доступны. Для проверки звука запусти трек.")
      : widgetOk
        ? "Виджет доступен, но поиск по ссылке и обновление профиля могут не работать."
        : meta
          ? "Данные загружаются, но виджет не ответил. Проверь, что подключение действует и для встроенного плеера."
          : route === "system"
            ? "Нет ответа от SoundCloud. Проверь, что VPN работает для Luneko и WebView2, или укажи свой прокси."
            : "Нет ответа. Проверь, что прокси запущен, а тип, адрес и порт указаны верно.";
}
function reconnect(resume = true) {
  ++checkSerial;
  closeSettings();
  updateRoute();
  // Do not touch local playback or a stream already in progress.
  const retry =
    current?.url && !playing && (waiting || (resume && failedStream));
  if (current?.url && !playing) {
    cancelApi?.();
    select(current, !!retry);
  } else render();
  if (state.profile) connectProfile(state.profile.url);
  if (radio) {
    cancelDiscovery();
    radio.sinceSearch = 3;
    refillWave();
    list();
  }
  notify(
    retry ? "Повторяем загрузку трека…" : "Обновляем подключение SoundCloud…",
  );
}
