<script setup lang="ts">
import { gameInfo, type RoomConfig } from '@game/shared'

const props = defineProps<{ config: RoomConfig; playing?: boolean }>()
const dialog = useTemplateRef('dialog')
const showHands = ref(false)
const name = computed(() => gameInfo(props.config.game).name)
const raise = 'Bấm Tố rồi nhập số, kéo thanh hoặc chọn mức có sẵn và xác nhận. Mức tố là tổng cược của bạn trong vòng này. Xem dòng “bỏ thêm” trước khi bấm.'
const allIn = 'Tất tay là cược hết số còn lại. Nếu người khác cược thêm, bạn chỉ có thể thắng phần hũ mình đã góp đủ.'
const guide = computed(() => {
  const { game, options, coins } = props.config
  const unit = coins ? 'xu' : 'chip'
  switch (game) {
    case 'tienlen':
      return [
        ['Đánh hết 13 lá trước', 'Ván đầu, ai giữ lá nhỏ nhất phải đánh bộ có lá đó. Ván sau người về nhất đi trước. Bấm từng lá để chọn, rồi bấm Đánh. Bí nước thì bấm Gợi ý.'],
        ['Đè bài', 'Đánh cùng loại, cùng độ dài và có lá cao nhất lớn hơn. Có thể đánh lẻ, đôi, bộ ba, tứ quý, sảnh từ 3 lá hoặc từ 3 đôi liên tiếp. Sảnh và đôi thông không chứa 2.'],
        ['Lá nào lớn hơn?', 'Từ nhỏ đến lớn là 3 đến 10, J, Q, K, A, 2. Cùng số thì bích < chuồn < rô < cơ. Ví dụ 6♣ 7♦ 8♠ đè được 5♥ 6♥ 7♥.'],
        ['Bỏ lượt', 'Bỏ là nghỉ đến hết vòng. Khi tất cả người khác đều bỏ, người vừa đánh được mở vòng mới bằng bộ bất kỳ.'],
        ['Chặt heo', 'Ba đôi thông chặt được một lá 2. Tứ quý chặt được một hoặc đôi 2 và ba đôi thông. Từ bốn đôi thông còn chặt được tứ quý và dây đôi ngắn hơn.'],
        ['Tránh cháy và thối', 'Nếu có người về nhất khi bạn chưa đánh lá nào, bạn bị cháy. Còn giữ heo hoặc hàng khi hết ván có thể bị trừ thêm điểm.'],
      ]
    case 'uno':
      return [
        ['Đánh hết 7 lá trước', 'Chọn lá cùng màu, cùng số hoặc cùng ký hiệu với lá trên bàn rồi bấm Đánh. Ví dụ trên bàn là 7 đỏ, bạn có thể đánh 3 đỏ hoặc 7 xanh.'],
        ['Bốc bài', 'Bấm Bốc 1 lá. Nếu đánh được lá vừa bốc, chọn đánh lá đó hoặc bấm Giữ lại để qua lượt.'],
        ['Lá đặc biệt', 'Cấm lượt bỏ qua người kế tiếp. Đảo chiều đổi hướng chơi. Với lá đổi màu hoặc +4, chọn màu cho lượt tiếp theo. +2 và +4 buộc người kế tiếp bốc bài và mất lượt nếu không hóa giải được.'],
        ['Hô UNO', 'Khi còn 2 lá, bật Hô UNO trước khi đánh xuống còn 1 lá. Nếu quên, bấm UNO! ngay. Ai bị bắt trước nước tiếp theo phải bốc thêm 2 lá.'],
        ['Cộng dồn ở bàn này', options.stack ? 'Được chồng +2 lên +2 hoặc +4 lên +4. Người không chồng tiếp phải bốc cả tổng.' : 'Không được cộng dồn. Khi bị phạt, bạn không thể đánh thêm lá phạt.'],
        ['Thách +4', options.challenge ? 'Nếu nghi người vừa đánh +4 còn lá cùng màu cũ, bấm Thách. Đúng thì họ bốc thay và bạn đi tiếp. Sai thì bạn bốc thêm 2 lá ngoài số phạt và mất lượt.' : 'Phòng này không bật thách +4.'],
      ]
    case 'xidach':
      return [
        ['So bài với nhà cái', 'Nhà con chọn phỉnh hoặc bấm Nhập để đặt từ 10 đến 100 theo bước 10, rồi nhận 2 lá. Cố đạt gần 21 nhất mà không vượt quá. Quá 21 là quắc.'],
        ['Tính điểm', 'J, Q, K tính 10. Lá số tính theo mặt. A tính 10 hoặc 11 khi có 2 lá, 1 hoặc 10 khi có 3 lá, và 1 khi có từ 4 lá. Máy tự chọn điểm có lợi.'],
        ['Rút hay dằn?', 'Rút để lấy thêm 1 lá. Nhà con từ 16 điểm có thể Dằn để dừng. Ví dụ 10 và 7 được 17, rút thêm 5 sẽ quắc.'],
        ['Khi làm cái', 'Từ 15 điểm, bấm Xét trên từng ghế hoặc Xét hết. Kết quả đã xét được giữ nguyên dù bạn rút thêm.'],
        ['Bài đặc biệt từ mạnh đến yếu', 'Xì bàng là hai A. Xì dách là A với 10, J, Q hoặc K ngay khi chia. Ngũ linh là 5 lá không quá 21. Cả ba đều hơn bài tính điểm thường.'],
        ['Cách trả thưởng', options.bonus ? 'Xì bàng ăn ba, xì dách và ngũ linh ăn đôi. Bài thường ăn một.' : 'Bàn này thắng ăn một, hòa không mất cược.'],
      ]
    case 'baicao':
    case 'lieng': {
      const cao = game === 'baicao'
      return [
        ['Xem 3 lá của bạn', `Mỗi người góp 10 ${unit}. Bấm từng lá hoặc Lật cả ba lá để xem riêng. ${cao ? 'Người đi trước luân phiên mỗi ván.' : 'Người thắng ván trước được nói trước.'}`],
        ['Một vòng cược', `Bấm ${cao ? 'Nhường' : 'Xem'} nếu chưa cần bỏ thêm. Khi có người tố, chọn Theo để góp đủ, Tố để nâng cược hoặc Úp để bỏ ván và mất phần đã góp.`],
        ['Tố và tất tay', raise + ' ' + allIn],
        ['So bài từ mạnh đến yếu', `Sáp (3 lá cùng số) > liêng (3 lá liên tiếp) > ${cao ? 'ba tây' : 'ảnh'} (cả 3 lá là J, Q hoặc K) > điểm. Sáp A cao nhất. Q K A là liêng lớn nhất, A 2 3 nhỏ nhất.`],
        ['Tính điểm', 'A tính 1, còn 10, J, Q, K tính 0. Lấy hàng đơn vị của tổng, cao nhất là 9. Ví dụ 8 + 7 + 4 = 19, được 9 điểm.'],
        ['Ai ăn hũ?', 'Nếu chỉ còn bạn chưa úp, bạn thắng ngay. Nếu còn nhiều người khi cược đã đủ, bài lớn nhất thắng. ' + (!cao && options.suits ? 'Bằng nhau thì so lá cao nhất, rồi so chất từ lớn đến nhỏ là rô, cơ, chuồn, bích.' : 'Bằng nhau thì chia hũ, không so chất.')],
      ]
    }
    case 'poker':
      return [
        ['Thắng hũ cược', 'Bạn thắng khi mọi đối thủ bỏ bài hoặc khi có bộ 5 lá mạnh nhất lúc so bài. Chọn 5 lá tốt nhất từ 2 lá riêng và 5 lá chung. Có thể dùng cả hai, một hoặc không dùng lá riêng nào.'],
        ['Bốn vòng cược', `Hai ghế đặt cược bắt buộc 5 và 10 ${unit}. Cược lần đầu sau khi nhận 2 lá riêng. Tiếp đó mở 3 lá chung (flop), lá thứ 4 (turn) và lá thứ 5 (river), mỗi lần mở có một vòng cược.`],
        ['Đến lượt bạn', 'Xem để qua lượt khi không cần góp thêm. Theo để góp đủ mức hiện tại. Bỏ bài để rời ván và mất phần đã góp. Ví dụ bạn đặt 5, mức hiện tại là 10 thì theo thêm 5.'],
        ['Tố và tất tay', raise + ' ' + allIn + ' Bạn có thể tất tay ngay vòng đầu, không cần đợi mở bài chung.'],
        ['Đọc dự đoán', 'Biểu đồ cho biết khả năng bạn đạt từng hạng bài khi mở đủ 5 lá chung. Đối thủ vẫn có thể có bài cao hơn. Xem lại các ván đã chơi trong Lịch sử.'],
      ]
    default:
      return null
  }
})
</script>

<template>
  <template v-if="guide">
    <button class="guide-button" :aria-label="`Hướng dẫn chơi ${name}`" :title="`Hướng dẫn chơi ${name}`" aria-haspopup="dialog" @click="dialog?.showModal()">?</button>
    <Teleport to="body">
      <dialog ref="dialog" class="guide" aria-labelledby="guide-title" @keydown.stop @close="showHands = false">
        <header>
          <div>
            <h2 id="guide-title">Cách chơi {{ name }}</h2>
            <small v-if="playing">Đồng hồ vẫn chạy khi bạn xem hướng dẫn.</small>
          </div>
          <button aria-label="Đóng hướng dẫn" @click="dialog?.close()">×</button>
        </header>
        <div v-if="config.game === 'poker'" class="switcher">
          <button :aria-pressed="!showHands" @click="showHands = false">Luật chơi</button>
          <button :aria-pressed="showHands" @click="showHands = true">Nhận biết thế bài</button>
        </div>
        <div :key="Number(showHands)" class="guide-body" tabindex="0">
          <PokerHandsGuide v-if="showHands" />
          <template v-else>
            <section v-for="([title, text], i) in guide" :key="title">
              <span>{{ i + 1 }}</span>
              <div><h3>{{ title }}</h3><p>{{ text }}</p></div>
            </section>
          </template>
        </div>
      </dialog>
    </Teleport>
  </template>
</template>

<style scoped>
.guide-button { width: 38px; height: 38px; padding: 0; border: 0; border-radius: 50%; background: var(--night); color: var(--gold); font: 400 20px var(--display); box-shadow: 0 0 0 1px #f6cd7666; }
.guide { width: min(500px, 94vw); max-height: 86dvh; margin: auto; padding: 0; overflow: hidden; border: 0; border-radius: 20px; background: var(--paper); color: var(--ink); overscroll-behavior: contain; }
.guide::backdrop { background: #08092399; }
.guide[open] { display: flex; flex-direction: column; }
.guide-body { margin: 6px 5px 10px 0; padding-bottom: 10px; overflow-y: auto; overscroll-behavior: contain; }
.guide-body:focus-visible { outline: 2px solid #b8873b; outline-offset: -2px; }
.guide-body::-webkit-scrollbar { width: 6px; }
.guide-body::-webkit-scrollbar-thumb { background: #c39955; border-radius: 8px; }
.guide-body::-webkit-scrollbar-thumb:hover { background: #946526; }
.guide-body::-webkit-scrollbar-track { background: #eadfc9; border-radius: 8px; }
.guide-body::-webkit-scrollbar-button { display: none; }
@supports not selector(::-webkit-scrollbar) {
  .guide-body { scrollbar-width: thin; scrollbar-color: #c39955 #eadfc9; }
}
.switcher { display: flex; padding: 0 14px; gap: 6px; background: #201c46; }
.switcher button { flex: 1; min-height: 40px; border: none; background: transparent; color: white; font-weight: 700; font-size: 14px; }
.switcher button[aria-pressed=true] { color: var(--gold); box-shadow: inset 0 -3px var(--gold); }
header { display: flex; justify-content: space-between; align-items: center; gap: 8px; padding: 14px 18px; color: white; background: #201c46; }
h2 { font: 400 18px/1.4 var(--display); color: var(--gold); }
header button { flex: none; width: 38px; height: 38px; background: #ffffff1a; border: 0; border-radius: 50%; color: white; font-size: 26px; }
section { display: flex; gap: 10px; margin: 16px 18px 0; }
section span { flex: none; text-align: center; width: 26px; height: 26px; line-height: 26px; font-weight: 800; border-radius: 50%; background: var(--gold); }
h3 { margin: 0; font-size: 16px; line-height: 26px; }
p { font-size: 14px; line-height: 1.55; margin: 3px 0 0; }
</style>
