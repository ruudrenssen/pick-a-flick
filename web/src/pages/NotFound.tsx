import { ErrorScreen } from '../components/ErrorScreen';
import { t } from '../i18n';

export function NotFound() {
  return <ErrorScreen kind="e404" title={t('notFound.title')} />;
}
