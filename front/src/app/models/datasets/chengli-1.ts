import { Dataset } from '../dataset.model';
import { Props } from '../filters.model';

export const chengli_1: Dataset = {
  id: 'CHENGLI-1',
  name: '成理一号',
  subName: 'CHENGLI-1',
  beta: false,
  apiValue: { dataset: 'CHENGLI-1' },
  date: {
    start: new Date('2024/01/01 00:00:00 UTC'),
    end: new Date(),
  },
  infoUrl: '',
  citationUrl: '',
  productTypes: [
    { apiValue: 'L2', displayName: 'L2' },
    { apiValue: 'EEC', displayName: 'EEC' },
    { apiValue: 'SLC_MAGNITUDE', displayName: 'SLC 源产品（幅度图）' },
    { apiValue: 'CROP', displayName: '灰度处理图' },
  ],
  beamModes: ['STRIP', 'SMMO', 'SSPOT'],
  polarizations: ['VV,VH', 'VV', 'HH'],
  platforms: [{ displayName: '成理一号', apiValue: 'CHENGLI-1' }],
  frequency: '',
  source: { name: 'Chengdu University of Technology', url: null },
  properties: [Props.USE_BEAM_MODE],
  description: 'CHENGLI_1_DESC',
  icon: '',
};

export default chengli_1;
