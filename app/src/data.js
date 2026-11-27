// 프로젝트 루트의 CSV 원본을 그대로 읽어 앱 데이터 모델을 만든다.
import gradeCSV from '../../국민체력100_성인_등급기준.csv?raw';
import bodyCSV from '../../국민체력100_성인_3등급_신체조성.csv?raw';
import peerCSV from '../../또래비교표.csv?raw';
import demoCSV from '../../국민체력100_회원_측정기록.csv?raw';
import { parseCSV } from './lib/csv.js';
import { buildStandards } from './lib/grading.js';
import { buildMembers } from './lib/members.js';
import { buildPeers } from './lib/peer.js';
import { exampleCSV, readMeasurements } from './lib/measurements.js';

const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

export const CONFIG = {
  refDate: today(), // 기준일: 오늘. 'YYYY-MM-DD'로 고정하거나 null(데이터 마지막 측정일)로 바꿀 수 있음
  absentMonths: 2, // '장기 미출석' = 마지막 측정 후 2개월 이상 측정 기록 없음 (달력 기준)
};

export const standards = buildStandards(parseCSV(gradeCSV), parseCSV(bodyCSV));
export const peers = buildPeers(parseCSV(peerCSV));
export const example = exampleCSV(CONFIG.refDate);
export function openMeasurements(text) {
  return buildMembers(readMeasurements(text), standards, CONFIG);
}
export const demo = openMeasurements(demoCSV);
