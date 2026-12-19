export interface Phrase {
  id: string;
  spanish: string;
  translation: string;
  level: 'A1' | 'A2' | 'B1' | 'B2';
  category: 'everyday' | 'travel' | 'work' | 'social' | 'emergency';
  grammarNote?: string;
  example?: string;
}

export const PHRASE_LIBRARY: Phrase[] = [
  // A1
  {
    id: 'p1',
    spanish: '¿Dónde está el baño?',
    translation: 'Where is the bathroom?',
    level: 'A1',
    category: 'everyday',
    grammarNote: 'Essential question using "dónde está" for locations.',
    example: 'Disculpa, ¿dónde está el baño por favor?'
  },
  {
    id: 'p2',
    spanish: '¿Cuánto cuesta esto?',
    translation: 'How much does this cost?',
    level: 'A1',
    category: 'travel',
    grammarNote: 'Using "costar" (o->ue stem-changing verb).',
    example: 'Me gusta esta chaqueta. ¿Cuánto cuesta esto?'
  },
  {
    id: 'p3',
    spanish: 'No entiendo muy bien.',
    translation: 'I do not understand very well.',
    level: 'A1',
    category: 'everyday',
    grammarNote: 'Useful polite disclaimer when conversing.',
    example: 'Hblas muy rápido. No entiendo muy bien.'
  },
  {
    id: 'p4',
    spanish: 'Me gustaría un café, por favor.',
    translation: 'I would like a coffee, please.',
    level: 'A1',
    category: 'everyday',
    grammarNote: 'Conditional of courtesy: "gustaría".',
    example: 'Buenos días. Me gustaría un café con leche, por favor.'
  },
  {
    id: 'p5',
    spanish: '¿Habla inglés?',
    translation: 'Do you speak English?',
    level: 'A1',
    category: 'travel',
    grammarNote: 'Formal address using 3rd person singular (usted).',
    example: 'Hola, disculpa. ¿Habla inglés?'
  },

  // A2
  {
    id: 'p6',
    spanish: '¿Podría repetirlo más despacio?',
    translation: 'Could you repeat it more slowly?',
    level: 'A2',
    category: 'everyday',
    grammarNote: 'Polite request using conditional "podría".',
    example: 'No capté todo. ¿Podría repetirlo más despacio?'
  },
  {
    id: 'p7',
    spanish: 'Estoy buscando una estación de metro.',
    translation: 'I am looking for a subway station.',
    level: 'A2',
    category: 'travel',
    grammarNote: 'Present continuous tense ("estar + gerundio").',
    example: 'Disel, estoy buscando una estación de metro cerca de aquí.'
  },
  {
    id: 'p8',
    spanish: '¿Qué me recomiendas probar?',
    translation: 'What do you recommend me to try?',
    level: 'A2',
    category: 'travel',
    grammarNote: 'Indirect object pronouns ("me") with recommendations.',
    example: 'Es mi primera vez en este restaurante. ¿Qué me recomiendas probar?'
  },
  {
    id: 'p9',
    spanish: 'Tengo una reserva a nombre de Carlos.',
    translation: 'I have a reservation under the name Carlos.',
    level: 'A2',
    category: 'travel',
    grammarNote: 'Expression of possession/state with "tener".',
    example: 'Buenas tardes, tengo una reserva a nombre de Carlos para dos personas.'
  },
  {
    id: 'p10',
    spanish: '¿A qué hora abre el museo?',
    translation: 'What time does the museum open?',
    level: 'A2',
    category: 'travel',
    grammarNote: 'Inquiring about schedules with "a qué hora".',
    example: 'Queremos visitar el centro histórico. ¿A qué hora abre el museo?'
  },

  // B1
  {
    id: 'p11',
    spanish: 'Si tuviera más tiempo, viajaría más.',
    translation: 'If I had more time, I would travel more.',
    level: 'B1',
    category: 'social',
    grammarNote: 'Second conditional (imperfect subjunctive + conditional).',
    example: 'Me encanta conocer nuevas culturas. Si tuviera más tiempo, viajaría más.'
  },
  {
    id: 'p12',
    spanish: 'No creo que sea una buena idea.',
    translation: 'I do not think that is a good idea.',
    level: 'B1',
    category: 'work',
    grammarNote: 'Subjunctive mood triggered by doubt/opinion in negative ("no creo que").',
    example: 'Es un proyecto arriesgado. No creo que sea una buena idea.'
  },
  {
    id: 'p13',
    spanish: 'Estoy de acuerdo con tu propuesta.',
    translation: 'I agree with your proposal.',
    level: 'B1',
    category: 'work',
    grammarNote: 'Idiomatic expression "estar de acuerdo".',
    example: 'Analicé los números y estoy de acuerdo con tu propuesta.'
  },
  {
    id: 'p14',
    spanish: '¿Podrías enviarme el informe por correo?',
    translation: 'Could you send me the report by email?',
    level: 'B1',
    category: 'work',
    grammarNote: 'Polite request with double object pronouns ("enviarme").',
    example: 'Terminé la reunión. ¿Podrías enviarme el informe por correo?'
  },
  {
    id: 'p15',
    spanish: 'Lo siento, se me ha olvidado por completo.',
    translation: 'I am sorry, I completely forgot about it.',
    level: 'B1',
    category: 'everyday',
    grammarNote: 'Accidental reflexive structure ("se me ha olvidado").',
    example: 'Tenía la cita hoy, pero lo siento, se me ha olvidado por completo.'
  },

  // B2
  {
    id: 'p16',
    spanish: 'A pesar de los desafíos, logramos el objetivo.',
    translation: 'Despite the challenges, we achieved the goal.',
    level: 'B2',
    category: 'work',
    grammarNote: 'Concessive prepositional phrase "a pesar de" + past preterite.',
    example: 'Fue un trimestre difícil, pero a pesar de los desafíos, logramos el objetivo.'
  },
  {
    id: 'p17',
    spanish: 'Dudo que hayan terminado a tiempo.',
    translation: 'I doubt that they have finished on time.',
    level: 'B2',
    category: 'work',
    grammarNote: 'Present perfect subjunctive ("hayan terminado") after expression of doubt.',
    example: 'El volumen de trabajo es enorme. Dudo que hayan terminado a tiempo.'
  },
  {
    id: 'p18',
    spanish: 'Vale la pena considerar todas las perspectivas.',
    translation: 'It is worth considering all perspectives.',
    level: 'B2',
    category: 'work',
    grammarNote: 'Idiomatic expression "valer la pena" + infinitive.',
    example: 'Antes de tomar una decisión final, vale la pena considerar todas las perspectives.'
  },
  {
    id: 'p19',
    spanish: 'Ojalá que el clima mejore para el fin de semana.',
    translation: 'I hope the weather improves for the weekend.',
    level: 'B2',
    category: 'social',
    grammarNote: 'Desire with "ojalá que" triggering the present subjunctive.',
    example: 'Tenemos planeado una excursión a la montaña. Ojalá que el clima mejore.'
  },
  {
    id: 'p20',
    spanish: 'No cabe duda de que este enfoque es más eficiente.',
    translation: 'There is no doubt that this approach is more efficient.',
    level: 'B2',
    category: 'work',
    grammarNote: 'Fixed expression "no cabe duda de que" + indicative.',
    example: 'Tras evaluar los resultados, no cabe duda de que este enfoque es más eficiente.'
  }
];

export function getPhrasesByLevel(level: 'A1' | 'A2' | 'B1' | 'B2'): Phrase[] {
  return PHRASE_LIBRARY.filter(p => p.level === level);
}

export function getPhrasesByCategory(category: Phrase['category']): Phrase[] {
  return PHRASE_LIBRARY.filter(p => p.category === category);
}
