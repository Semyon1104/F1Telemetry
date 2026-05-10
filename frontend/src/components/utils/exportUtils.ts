// frontend/src/utils/exportUtils.ts
import domtoimage from 'dom-to-image';

export const handleExportPNG = async (
  elementRef: React.RefObject<HTMLDivElement | null>,
  chartMode?: string,
  paceSubMode?: string,
  title?: string
) => {
  if (!elementRef.current) return;

  try {
    const button = document.querySelector('#export-laptime-btn, #export-fasts-btn, #export-qualifying-btn');
    if (button) {
      button.textContent = 'ЭКСПОРТ...';
      button.setAttribute('disabled', 'true');
    }

    // Небольшая задержка для рендеринга
    await new Promise(resolve => setTimeout(resolve, 100));

    // Получаем размеры элемента
    const node = elementRef.current;
    const width = node.offsetWidth;
    const height = node.offsetHeight;

    // Увеличиваем масштаб для лучшего качества (4x вместо 1)
    const scale = 4;

    // Создаём canvas с нужным размером
    const canvas = document.createElement('canvas');
    canvas.width = width * scale;
    canvas.height = height * scale;
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;

    const dataUrl = await domtoimage.toPng(node, {
      quality: 1,
      bgcolor: '#cfcfcf',
      style: {
        'font-family': "'Formula1-Bold_web_0', 'Formula1-Regular_web_0', sans-serif",
        'transform': `scale(${scale})`,
        'transform-origin': 'top left',
        'width': `${width}px`,
        'height': `${height}px`
      },
      width: width * scale,
      height: height * scale
    });

    const link = document.createElement('a');
    const timestamp = new Date().toISOString().slice(0, 19).replace(/:/g, '-');
    let fileName = 'f1_export.png';

    if (title) {
      const cleanTitle = title.replace(/[^a-zA-Z0-9]/g, '_');
      fileName = `f1_${cleanTitle}_${timestamp}.png`;
    } else if (chartMode) {
      fileName = `f1_${chartMode}_${paceSubMode || ''}_${timestamp}.png`;
    }

    link.download = fileName;
    link.href = dataUrl;
    link.click();

  } catch (error) {
    console.error('Ошибка при экспорте PNG:', error);
    alert('Ошибка при сохранении');
  } finally {
    const button = document.querySelector('#export-laptime-btn, #export-fasts-btn, #export-qualifying-btn');
    if (button) {
      button.textContent = 'СОХРАНИТЬ КАК PNG';
      button.removeAttribute('disabled');
    }
  }
};