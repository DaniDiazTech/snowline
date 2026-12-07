const messages = {
  state: {
    sender: 'Corredor A',
    payload: 'Tick, posición, velocidad y otros datos de la pose.',
    topic: 's/<id>',
    policy: 'QoS 0, sin reintento',
    receivers: 'Corredores B y C',
    subscription: 's/+',
    action: 'Conservan las muestras recientes e interpolan entre ellas.',
    note: 'Si se pierde una posición, la siguiente actualización toma su lugar.',
  },
  control: {
    sender: 'Anfitrión',
    payload: 'Por ejemplo, un snapshot con la semilla, los ajustes y la hora de salida.',
    topic: 'ctl',
    policy: 'QoS 1 para el snapshot',
    receivers: 'Corredores de la sala',
    subscription: 'ctl',
    action: 'Actualizan su estado de sala y arman la cuenta regresiva.',
    note: 'QoS 1 permite reintentar y puede entregar el mensaje más de una vez. Ping y heartbeat usan QoS 0.',
  },
  meta: {
    sender: 'Anfitrión',
    payload: 'Anfitrión, fase de la sala y número de jugadores.',
    topic: 'meta',
    policy: 'QoS 1, retenido',
    receivers: 'Quien se suscribe',
    subscription: 'meta',
    action: 'Recibe el último estado publicado, aunque se conecte después.',
    note: 'Los temas se agrupan por código de sala. El broker conserva el último mensaje retenido del tema meta.',
  },
};

const buttons = Array.from(document.querySelectorAll('[data-topic]'));
const flow = document.querySelector('.mqtt-flow');
let animation;
let pauseRace;
const play = document.querySelector('#mqtt-play');
const step = document.querySelector('#mqtt-step');
const monitor = document.querySelector('#mqtt-packets');
const direction = document.querySelector('#mqtt-direction');
play.disabled = step.disabled = true;

const screens = document.querySelector('#mqtt-screen-a');
const observer = new IntersectionObserver((entries) => {
  if (entries.some((entry) => entry.isIntersecting)) {
    observer.disconnect();
    import('./mqtt-race.js?v=2').then(({ mountMqttRace }) => {
      pauseRace = mountMqttRace();
      play.disabled = step.disabled = false;
    });
  }
});
observer.observe(screens);


for (const button of buttons) {
  button.addEventListener('click', () => {
    const topic = button.dataset.topic;
    const message = messages[topic];
    flow.dataset.activeTopic = topic;
    const raceTopic = topic === 'state';
    direction.textContent = raceTopic ? '↔' : '→';
    play.hidden = step.hidden = !raceTopic;
    monitor.parentElement.hidden = !raceTopic;
    if (!raceTopic) pauseRace?.();
    for (const [field, value] of Object.entries(message)) {
      document.querySelector('#mqtt-' + field).textContent = value;
    }
    for (const control of buttons) control.setAttribute('aria-pressed', control === button);
    flow.classList.remove('firing');
    cancelAnimationFrame(animation);
    animation = requestAnimationFrame(() => {
      animation = requestAnimationFrame(() => flow.classList.add('firing'));
    });
  });
}
