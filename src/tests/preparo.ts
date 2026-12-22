import { configure } from '@testing-library/dom';

// The calendar and other parts load on demand; on a busy machine that takes longer than the default second.
configure({ asyncUtilTimeout: 4000 });
