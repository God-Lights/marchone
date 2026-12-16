import * as THREE from "three";
import { CollisionSet } from "./geo";
import { buildBowl } from "../stadium/seating/bowl";
import { buildSeatTable, type SeatTable } from "../stadium/seating/layout";
import { buildSeats, type SeatMeshes } from "../stadium/seating/seats";
import { buildSectionSigns } from "../stadium/seating/signs";
import { buildRails } from "../stadium/seating/rails";
import { buildField } from "../stadium/field/field";
import { buildFieldProps } from "../stadium/field/props";
import { buildScoreboard, type Scoreboard } from "../stadium/field/scoreboard";
import { buildRoof, type Roof } from "../stadium/roof/roof";
import { buildExterior } from "../stadium/exterior/exterior";
import { buildConcourse, buildStructures } from "../stadium/concourse/concourse";
import { CENTER, GROUND_Y } from "../data/stadium";
import { applyModelOverrides } from "./models";

export interface StadiumWorld {
  group: THREE.Group;
  collision: CollisionSet;
  seats: SeatTable;
  seatMeshes: SeatMeshes;
  scoreboard: Scoreboard;
  roof: Roof;
  spawns: { plaza: { x: number; y: number; z: number; yaw: number }; ground: { x: number; y: number; z: number; yaw: number } };
  stats: { triangles: number; colliders: number };
}

/** Builds every stadium part and returns render objects + simplified collision data. */
export async function buildStadium(progress: (p: number, label: string) => void): Promise<StadiumWorld> {
  const tick = () => new Promise<void>((r) => setTimeout(r, 0));
  const group = new THREE.Group();
  group.name = "gocheok-sky-dome";
  const collision = new CollisionSet();
  let triangles = 0;

  progress(0.05, "관중석 구조 생성");
  await tick();
  const bowl = buildBowl();
  group.add(bowl.mesh); collision.merge(bowl.collision); triangles += bowl.triangles;

  progress(0.2, "좌석 배치");
  await tick();
  const seats = buildSeatTable();
  const seatMeshes = buildSeats(seats);
  group.add(seatMeshes.group);
  group.add(buildSectionSigns(seats));

  progress(0.4, "그라운드");
  await tick();
  const field = buildField();
  group.add(field.group); collision.merge(field.collision);
  const props = buildFieldProps();
  group.add(props.group); collision.merge(props.collision);
  const rails = buildRails();
  group.add(rails.group); collision.merge(rails.collision);
  const scoreboard = buildScoreboard();
  group.add(scoreboard.group); collision.merge(scoreboard.collision);

  progress(0.6, "지붕 및 철골 트러스");
  await tick();
  const roof = buildRoof();
  group.add(roof.group);

  progress(0.8, "외부 광장 및 편의시설");
  await tick();
  const ext = buildExterior();
  group.add(ext.group); collision.merge(ext.collision);
  const con = buildConcourse();
  group.add(con.group); collision.merge(con.collision);
  const st = buildStructures();
  group.add(st.group); collision.merge(st.collision);

  progress(0.93, "모델 확인");
  await applyModelOverrides(group, collision);
  progress(0.95, "마무리");
  await tick();
  void CENTER; void GROUND_Y;
  return {
    group, collision, seats, seatMeshes, scoreboard, roof,
    spawns: { plaza: ext.spawn, ground: { x: 0, y: 0.05, z: 4, yaw: 0 } },
    stats: { triangles, colliders: collision.tri.length + collision.boxes.length },
  };
}
