import { formatDateTime } from './supabase';

export function downloadAlertPng(alerta) {
  const canvas = document.createElement('canvas');
  canvas.width = 1200;
  canvas.height = 760;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, canvas.width, 105);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 34px Arial';
  ctx.fillText('ALERTA DE ENTREGA DE EPI', 48, 45);
  ctx.font = '22px Arial';
  ctx.fillText('Troca antes da vida útil prevista com motivo de perda', 48, 78);

  ctx.fillStyle = '#dc2626';
  ctx.fillRect(48, 135, 1104, 8);

  const lines = [
    ['Colaborador', alerta.colaborador || alerta.colaboradores?.nome || '-'],
    ['Matrícula', alerta.matricula || alerta.colaboradores?.matricula || '-'],
    ['Área/Função', `${alerta.area || '-'} / ${alerta.funcao || '-'}`],
    ['EPI', alerta.epi || alerta.epis?.descricao || '-'],
    ['CA', alerta.ca || alerta.epis?.ca || '-'],
    ['Tamanho', alerta.tamanho || alerta.epis?.tamanho || '-'],
    ['Motivo informado', alerta.motivo || '-'],
    ['Última entrega', formatDateTime(alerta.ultima_entrega || alerta.ultima_entrega_data)],
    ['Nova entrega', formatDateTime(alerta.nova_entrega || alerta.nova_entrega_data)],
    ['Vida útil prevista', `${alerta.vida_util_dias ?? '-'} dias`],
    ['Tempo real de uso', `${alerta.dias_reais_uso ?? '-'} dias`]
  ];

  let y = 190;
  lines.forEach(([label, value]) => {
    ctx.fillStyle = '#475569';
    ctx.font = 'bold 22px Arial';
    ctx.fillText(label, 70, y);
    ctx.fillStyle = '#0f172a';
    ctx.font = '24px Arial';
    wrapText(ctx, String(value), 360, y, 740, 30);
    y += 48;
  });

  ctx.fillStyle = '#334155';
  ctx.font = '18px Arial';
  ctx.fillText('Documento gerado automaticamente pelo Sistema de Controle de EPI.', 70, 705);

  const link = document.createElement('a');
  const nome = (alerta.colaborador || alerta.colaboradores?.nome || 'colaborador').replace(/[^a-z0-9]/gi, '_').toLowerCase();
  link.download = `alerta_epi_${nome}.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
}

function wrapText(ctx, text, x, y, maxWidth, lineHeight) {
  const words = text.split(' ');
  let line = '';
  for (let n = 0; n < words.length; n++) {
    const testLine = line + words[n] + ' ';
    const metrics = ctx.measureText(testLine);
    const testWidth = metrics.width;
    if (testWidth > maxWidth && n > 0) {
      ctx.fillText(line, x, y);
      line = words[n] + ' ';
      y += lineHeight;
    } else {
      line = testLine;
    }
  }
  ctx.fillText(line, x, y);
}
