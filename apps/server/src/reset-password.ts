import { randomInt } from 'node:crypto'
import { MIN_ACCOUNT_PASSWORD } from '@game/shared'
import { wallet } from './wallet'

const [login, chosen] = process.argv.slice(2)
if (!login || (chosen && chosen.length < MIN_ACCOUNT_PASSWORD)) {
  console.error(`Cách dùng: reset-password <tên đăng nhập> [mật khẩu mới, ít nhất ${MIN_ACCOUNT_PASSWORD} ký tự]`)
  process.exit(1)
}
const password = chosen ?? Array.from({ length: 10 }, () => 'abcdefghjkmnpqrstuvwxyz23456789'[randomInt(31)]).join('')
if (!(await wallet.resetPassword(login, password))) {
  console.error(`Không có tài khoản "${login}"`)
  process.exit(1)
}
console.log(`Mật khẩu mới của "${login}": ${password}\nCác máy đang đăng nhập tài khoản này đã bị đăng xuất.`)
