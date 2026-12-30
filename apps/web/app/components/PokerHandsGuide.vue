<script setup lang="ts">
import { cardLabel, parseCards } from '@game/core'

const hands = [
  ['Thùng phá sảnh', '10h Jh Qh Kh Ah', 'Năm lá liên tiếp cùng chất. So lá kết thúc sảnh. Bộ 10 đến A cùng chất như hình là sảnh rồng, mạnh nhất Poker.'],
  ['Tứ quý', '9s 9c 9d 9h As', 'Bốn lá cùng số và một lá lẻ. So bộ bốn trước. Nếu cả hai cùng dùng tứ quý trên bàn, lá lẻ cao hơn sẽ thắng.'],
  ['Cù lũ', '8c 8d 8h Ks Kh', 'Một bộ ba và một đôi. So bộ ba trước rồi mới so đôi. Ba 8 kèm đôi K vẫn thua ba 9 kèm đôi 2.'],
  ['Thùng', 'Ad Jd 8d 5d 2d', 'Năm lá cùng chất nhưng không liên tiếp. So từng lá từ cao xuống thấp. Nếu cùng có A, lá cao thứ hai quyết định trước, rồi đến các lá còn lại.'],
  ['Sảnh', '5s 6h 7c 8s 9d', 'Năm lá liên tiếp, khác ít nhất một chất. Sảnh đến 9 thắng sảnh đến 8. A có thể đứng đầu A–2–3–4–5 hoặc cuối 10–J–Q–K–A. Q–K–A–2–3 không phải sảnh.'],
  ['Sám cô', '7s 7d 7h Ac 4s', 'Ba lá cùng số và hai lá lẻ khác số. So bộ ba, rồi so lần lượt hai lá lẻ từ cao xuống thấp. Nếu hai lá lẻ tạo thành đôi, bạn có cù lũ.'],
  ['Hai đôi', 'Qs Qd 6c 6h 9s', 'Hai đôi khác nhau và một lá lẻ. So đôi cao trước, rồi đôi thấp, cuối cùng là lá lẻ. Đôi Q và đôi 6 thắng đôi J và đôi 10.'],
  ['Đôi', 'Js Jh Ac 8d 5c', 'Hai lá cùng số và ba lá lẻ. So đôi trước, sau đó so ba lá lẻ từ cao xuống thấp. Cùng đôi J thì A–8–5 thắng A–7–6 vì 8 lớn hơn 7.'],
  ['Mậu thầu', 'As Jd 8c 6h 3s', 'Không tạo được bộ nào ở trên. So lá cao nhất, nếu bằng thì so tiếp từng lá. Bộ này gọi là A cao, thắng mọi bộ mậu thầu chỉ có K cao.'],
] as const
const examples = hands.map(([name, text, description]) => ({ name, cards: parseCards(text), description }))
</script>

<template>
  <div class="hands">
    <p>Chọn <b>5 lá mạnh nhất</b> trong 7 lá. Danh sách xếp từ mạnh đến yếu. Hạng trên luôn thắng hạng dưới, bất kể chất.</p>
    <article v-for="({ name, cards, description }, i) in examples" :key="name">
      <h3><span>{{ i + 1 }}</span>{{ name }}</h3>
      <div class="example" role="img" :aria-label="cards.map(cardLabel).join(' ')">
        <PlayingCard v-for="card in cards" :key="card" :card="card" />
      </div>
      <p>{{ description }}</p>
    </article>
    <article>
      <h3>Khi nào chia hũ?</h3>
      <p>Chỉ so 5 lá tốt nhất. Lá phụ trong bộ 5 lá gọi là kicker. Nếu hai bộ bằng nhau cả hạng lẫn giá trị từng lá thì chia hũ. Không so chất hay lá thứ 6 và thứ 7.</p>
      <p>Ví dụ, bàn mở 10♠ J♠ Q♠ K♠ A♠. Mọi người còn trong ván đều dùng cùng sảnh rồng nên chia hũ, dù bạn cầm đôi A.</p>
    </article>
  </div>
</template>

<style scoped>
.hands { padding: 14px 18px 0; }
article { margin-top: 16px; padding-top: 14px; border-top: 1px solid #211b4426; }
h3 { display: flex; align-items: center; gap: 10px; margin: 0; font-size: 16px; }
h3 span { border-radius: 50%; background: var(--gold); width: 26px; line-height: 26px; text-align: center; }
.example { --cw: clamp(36px, 12vw, 48px); display: flex; gap: 7px; margin: 10px 0; }
p { margin: 6px 0 0; font-size: 14px; line-height: 1.55; }
</style>
