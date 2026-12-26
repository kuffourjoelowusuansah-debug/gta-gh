import * as THREE from 'three';

const spare: Float64Array[] = [];

/**
 * A list of numbers that scenery is put together in. The room it takes is kept and used again for the next piece of
 * scenery: throwing it away each time left a couple of hundred megabytes for the phone to clear up on every arrival.
 */
export class Scratch {
  private data = spare.pop() ?? new Float64Array(1 << 15);
  length = 0;

  push(a: number, b: number, c?: number) {
    if (this.length + 3 > this.data.length) {
      const bigger = new Float64Array(this.data.length * 2);
      bigger.set(this.data);
      this.data = bigger;
    }
    this.data[this.length++] = a;
    this.data[this.length++] = b;
    if (c !== undefined) this.data[this.length++] = c;
  }

  /** Hand the finished numbers over, in threes measured from (ox, oz) if given, and give the room back. */
  take(itemSize: number, ox = 0, oz = 0): THREE.BufferAttribute {
    const n = this.length;
    const d = this.data;
    const out = new Float32Array(n);
    if (ox || oz) {
      for (let i = 0; i < n; i += 3) {
        out[i] = d[i] - ox;
        out[i + 1] = d[i + 1];
        out[i + 2] = d[i + 2] - oz;
      }
    } else for (let i = 0; i < n; i++) out[i] = d[i];
    this.drop();
    return new THREE.BufferAttribute(out, itemSize);
  }

  /** Not needed after all. */
  drop() {
    if (spare.length < 24 && this.data.length) spare.push(this.data);
    this.data = NONE;
    this.length = 0;
  }
}

/** A whole place is finished: let go of the room as well. */
export function emptyScratch() {
  spare.length = 0;
}

const NONE = new Float64Array(0);
