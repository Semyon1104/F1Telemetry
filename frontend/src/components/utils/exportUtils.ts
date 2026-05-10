// frontend/src/utils/exportUtils.ts
import html2canvas from 'html2canvas';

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

    // Просто делаем скриншот, без лишних манипуляций
    const canvas = await html2canvas(elementRef.current, {
      scale: 2,
      backgroundColor: '#ffffff',
      useCORS: true,
      logging: false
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
    link.href = canvas.toDataURL();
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