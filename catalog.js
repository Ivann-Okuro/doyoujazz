import {day} from './library.js'

// IDs and tag order correspond to the 0.0.3 Android starter.
const labels = [
  ['джаз', '🎷', '#b8792f'], ['расколбас', '🔥', '#b43624'],
  ['вокал', '🎤', '#c76588'], ['медлячок', '🌙', '#4c66a2'],
  ['инструментал', '🎹', '#41796b'], ['скрипка', '🎻', '#c48454'],
  ['лайт', '✨', '#7e9144'], ['грузные', '⚡', '#784d95']
]
const repertoire = [
  ['Autumn Миг', 'джаз инструментал лайт'],
  ['September', 'инструментал грузные расколбас'],
  ['Last Christmas', 'вокал джаз расколбас'],
  ['Чумачечая весна', 'вокал расколбас'],
  ['Sweet Bereza', 'инструментал расколбас грузные'],
  ['Зомби скорпионы', 'инструментал расколбас грузные'],
  ['I want to cow free', 'инструментал лайт'],
  ['Le vie en rose', 'инструментал джаз лайт'],
  ['Abba на заре', 'инструментал скрипка грузные расколбас'],
  ['Ялта Paradise', 'инструментал скрипка расколбас'],
  ['А снег идёт', 'вокал джаз'],
  ['На сиреневой луне', 'вокал медлячок лайт'],
  ['Я тебя подожду', 'вокал джаз медлячок'],
  ['Люби меня Believer', 'вокал расколбас скрипка'],
  ['Старый рояль', 'вокал джаз лайт'],
  ['Каждую ночь Be Happy', 'вокал'],
  ['Dancin Вахтёрам', 'грузные расколбас инструментал'],
  ['Зайцы to the Moon', 'скрипка джаз расколбас'],
  ['Караван', 'расколбас джаз инструментал'],
  ['Кисас', 'джаз вокал лайт'],
  ['КиШ Лесник', 'лайт инструментал'],
  ['Цой Перемен', 'расколбас инструментал'],
  ['Подмосковный Feeling Good', 'лайт инструментал'],
  ['Шёпот батарейки', 'расколбас инструментал'],
  ['Alleluia взойдёт', 'медлячок инструментал'],
  ["Can't help falling in love", 'медлячок вокал джаз лайт'],
  ["Can't take my eyes off of you", 'джаз вокал'],
  ['Creep', 'вокал грузные расколбас'],
  ['Hit the road, Jack', 'джаз вокал'],
  ['Just the two of us', 'лайт джаз инструментал'],
  ['Let it Ёлочка', 'инструментал джаз лайт'],
  ['L-O-V-E', 'джаз вокал'],
  ['Magic Шурик', 'джаз инструментал'],
  ['Moon River', 'скрипка джаз медлячок'],
  ['Never gonna 18+ Наруто', 'инструментал расколбас'],
  ['Only You', 'джаз инструментал лайт'],
  ['Sunny', 'инструментал вокал джаз'],
  ['Sway', 'вокал джаз'],
  ['Take five', 'джаз инструментал лайт']
]

export function starter() {
  const tags = labels.map(([name, emoji, color], i) => ({
    name, emoji, color: parseInt(color.slice(1), 16) | 0xff000000, id: `tag${i}`
  }))
  const songs = repertoire.map(([title, words], i) => ({
    title, tags: words.split(' ').map(word => tags.find(t => t.name === word)), id: `track${i}`
  }))
  const set = (...indexes) => indexes.map(i => songs[i])
  const concerts = [
    { name:'Джаз при свечах', date:day(7), sets:[set(0,1,2,7), set(33,36,37,38)],
      id:'demo1', mic:false, example:true, kind:'Concert', art:'Sax', photo:null },
    { name:'Вечер на крыше', date:day(35), sets:[set(0,33,29), set(2,27,28)],
      id:'demo2', mic:true, example:true, kind:'Concert', art:'Mic', photo:null }
  ]
  return { songs, tags, concerts, currentId: concerts[0].id, version:1 }
}
