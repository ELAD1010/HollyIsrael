import { Vector3 as V, MathUtils as M } from 'three'
import { angle, type Vehicle } from './vehicle'
export class ParkingBay {
  center = new V(7, 0, 0)
  dwell = 0
  accuracy = 0
  feedback = ''
  constructor(
    public tolerance = 0.31,
    public hold = 0.85,
  ) {}
  detect(c: Vehicle, dt: number) {
    const x = Math.abs(c.pos.x - this.center.x),
      z = Math.abs(c.pos.z - this.center.z)
    const error = Math.abs(angle(c.yaw - Math.PI))
    const inside =
      x + 0.5 * (c.size[0] * Math.cos(error) + c.size[1] * Math.sin(error)) < 1.99 && x < 1.08 && z < 2.62
    const aligned = error < this.tolerance
    this.dwell = inside && aligned && Math.abs(c.speed) < 0.14 ? this.dwell + dt : 0
    this.feedback =
      c.pos.z < -2.62 && error < 0.8
        ? 'עברתם את החניה – סעו לאחור עם S'
        : x < 1.72 && z < 4 && !aligned
          ? 'יישרו את הרכב בכיוון החץ'
          : !inside
            ? c.pos.x < 4.74 && c.pos.z > 5
              ? 'פנו קלות ימינה עם D לעבר המסגרת'
              : 'היכנסו למסגרת הירוקה'
            : !aligned
              ? 'יישרו את הרכב בכיוון החץ'
              : !this.dwell
                ? 'עצרו עם מקש הרווח'
                : 'הישארו במקום…'
    if (this.dwell >= this.hold) {
      this.accuracy = Math.round(M.clamp(100 - x * 21 - z * 6 - error * 68, 1, 100))
      return true
    }
    return false
  }
}
