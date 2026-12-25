const $ = (id) => document.getElementById(id);
const describe = (b) => [b.room, b.date, `${b.start}-${b.end}`, b.title].join(' · ');

function element(tag, text) {
  const node = document.createElement(tag);
  node.textContent = text;
  return node;
}

async function api(path, body) {
  const options = body && {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  };
  const response = await fetch(path, options);
  const data = await response.json();
  if (!response.ok) throw new Error(data.error);
  return data;
}

async function refreshBookings() {
  const { bookings } = await api('/api/bookings');
  const key = (b) => `${b.date} ${b.start} ${b.room}`;
  bookings.sort((a, b) => key(a).localeCompare(key(b)));
  $('bookings').replaceChildren(
    ...(bookings.length ? bookings.map((b) => element('li', describe(b))) : [element('li', '目前沒有預約')]),
  );
}

function proposalCard(proposal) {
  const card = document.createElement('article');
  const button = element('button', '確認預約');
  button.type = 'button';
  button.addEventListener('click', async () => {
    button.disabled = true;
    try {
      const { booking } = await api('/api/confirm', { id: proposal.id });
      $('reply').textContent = `預約成功：${describe(booking)}`;
    } catch (error) {
      $('reply').textContent = `預約失敗：${error.message}`;
    }
    card.remove();
    await refreshBookings().catch(showError);
  });
  card.append(element('p', describe(proposal)), button);
  return card;
}

function showError(error) {
  $('reply').textContent = `發生錯誤：${error.message}`;
}

$('chat-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  $('send').disabled = true;
  $('proposals').replaceChildren();
  $('reply').textContent = '處理中…';
  try {
    const { reply, proposals } = await api('/api/chat', { message: $('message').value });
    $('reply').textContent = reply;
    $('proposals').replaceChildren(...proposals.map(proposalCard));
  } catch (error) {
    showError(error);
  } finally {
    $('send').disabled = false;
  }
});

refreshBookings().catch(showError);
