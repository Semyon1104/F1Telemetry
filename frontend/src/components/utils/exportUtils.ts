import html2canvas from 'html2canvas';

export const handleExportPNG = async (
  chartRef: React.RefObject<HTMLDivElement | null>,
  chartMode: string,
  paceSubMode?: string,
  title?: string
) => {
  if (!chartRef.current) return;

  try {
    // Определяем, какая кнопка используется
    const buttonId = title ? 'export-qualifying-btn' : 'export-btn';
    const button = document.getElementById(buttonId);
    if (button) {
      button.textContent = 'Сохранение...';
      button.setAttribute('disabled', 'true');
    }

    let originalStyles: Array<{ element: HTMLElement; overflow: string; maxWidth: string; width: string }> = [];

    // Для таблицы гоночного темпа убираем ограничения
    if (chartMode === 'pace' && paceSubMode === 'table') {
      const containers = [
        chartRef.current,
        chartRef.current.parentElement,
        chartRef.current.closest('.MuiPaper-root'),
        chartRef.current.closest('.MuiContainer-root')
      ];

      containers.forEach(container => {
        if (container && container instanceof HTMLElement) {
          originalStyles.push({
            element: container,
            overflow: container.style.overflow,
            maxWidth: container.style.maxWidth,
            width: container.style.width
          });
          container.style.overflow = 'visible';
          container.style.maxWidth = 'none';
          container.style.width = 'auto';
        }
      });

      const tableContainer = chartRef.current.querySelector('.MuiTableContainer-root');
      const table = chartRef.current.querySelector('table');
      if (tableContainer) {
        originalStyles.push({
          element: tableContainer as HTMLElement,
          overflow: (tableContainer as HTMLElement).style.overflow,
          maxWidth: (tableContainer as HTMLElement).style.maxWidth,
          width: (tableContainer as HTMLElement).style.width
        });
        (tableContainer as HTMLElement).style.overflow = 'visible';
        (tableContainer as HTMLElement).style.maxHeight = 'none';
      }
      if (table) {
        (table as HTMLElement).style.minWidth = 'max-content';
      }
    }

    // Временно увеличиваем видимость водяного знака
    const watermarkCorner = chartRef.current.querySelector('.watermark-corner');
    const watermarkCenter = chartRef.current.querySelector('.watermark-center');
    if (watermarkCorner) (watermarkCorner as HTMLElement).style.opacity = '0.3';
    if (watermarkCenter) (watermarkCenter as HTMLElement).style.opacity = '0.2';

    const canvas = await html2canvas(chartRef.current, {
      scale: 2,
      backgroundColor: '#ffffff',
      logging: false,
      useCORS: true,
      windowWidth: chartRef.current.scrollWidth,
      windowHeight: chartRef.current.scrollHeight,
    });

    // Возвращаем оригинальные стили
    originalStyles.forEach(({ element, overflow, maxWidth, width }) => {
      element.style.overflow = overflow;
      element.style.maxWidth = maxWidth;
      element.style.width = width;
    });

    if (watermarkCorner) (watermarkCorner as HTMLElement).style.opacity = '0.12';
    if (watermarkCenter) (watermarkCenter as HTMLElement).style.opacity = '0.072';

    // Создаем имя файла
    const link = document.createElement('a');
    const timestamp = new Date().toISOString().slice(0, 19).replace(/:/g, '-');

    let filename;
    if (title) {
      // Для квалификации
      const safeTitle = title.replace(/[^a-zа-яё\s]/gi, '_').replace(/\s/g, '_');
      filename = `qualifying_${safeTitle}_${timestamp}.png`;
    } else {
      // Для гонки/спринта
      filename = `race_pace_${timestamp}.png`;
    }

    link.download = filename;
    link.href = canvas.toDataURL('image/png');
    link.click();

  } catch (error) {
    console.error('Ошибка при сохранении:', error);
    alert('Ошибка при сохранении');
  } finally {
    const buttonId = title ? 'export-qualifying-btn' : 'export-btn';
    const button = document.getElementById(buttonId);
    if (button) {
      button.textContent = title ? 'Сохранить как PNG' : 'Сохранить график как PNG';
      button.removeAttribute('disabled');
    }
  }
};