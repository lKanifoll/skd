'use strict'
import m from 'mithril';
import genUuid from 'uuid/v1';
import StaffModel from '../../models/staff';
import Status from '../status';
import Field from '../../models/field';
import Form from '../common/form';
import ProgressBarControl from '../common/progress-bar-control';
import StaffPropertyModel from '../../models/staff-property';
import AccessProfileModel from '../../models/access-profile'
import DirectoryModel from '../../models/directory';


export default class StaffMassEditor {
  constructor() {
    this.status = new Status();
    this.staffList = null;
    this.search = null;
    this.searchStaffList = [];
    this.employee = null;
    this.singleMode = false;
    this.dirs = null;
    this.props = null;
    this.accessProfiles = null;

    this.formOptions = {
      title: 'Редактирование',
      fields: [],
      formData: {},
      loading: true,
      error: null,
      isFieldsSelectable: true,
      buttonText: 'Сохранить',
      deleteOptions: {
        enabled: false,
        question: '',
        ondelete: null
      }
    };

    this.progressOptions = {
      progress: 0,
      info: null,
      title: 'Сохранение'
    };

    this.unnecessaryFields = [
      'name',
      'surname',
      'second_name'
    ];
  }

  updateFormDataByEmployee(formData, employee) {
    if (this.props) {
      this.props.forEach(prop => {
        switch (prop.type) {
          case 'directory_entry': {
            formData[prop.name] = (employee && employee.getProperty(prop.name))? employee.getProperty(prop.name) : '';
            break;
          }
          case 'integer':
            formData[prop.name] = (employee && employee.getProperty(prop.name))? employee.getProperty(prop.name) : '0';
            break;
          default: 
            formData[prop.name] = (employee && employee.getProperty(prop.name))? employee.getProperty(prop.name) : '';
        }
      })
    }

    formData['access_profile'] = (employee)? employee.access_profile : '';
  }

  updateEmployeeByFormData(employee, formData) {
    this.formOptions.fields
      .filter(f => f.checked)
      .forEach(f => {
        const prop = this.props.find(p => p.name === f.name);

        if (prop) {
          switch (prop.type) {
            case 'directory_entry': {
              employee.setProperty(f.name, formData[f.name]);
              break;
            }
            case 'integer':
              employee.setProperty(f.name, +formData[f.name]);
              break;
            default:
              employee.setProperty(f.name, formData[f.name]);
          }
        } else {
          employee.access_profile = formData['access_profile'];
        }
      });
  }

  getFieldTypeByPropertyType(propType) {
    switch (propType) {
      case 'string':
        return 'text';
      case 'integer':
        return 'text';
      case 'directory_entry':
        return 'dropdown';
      default:
        return 'text';
    }
  }

  getFieldByProperty(prop) {
    let field = new Field(prop.name, prop.display_name, this.getFieldTypeByPropertyType(prop.type));

    if (prop.type === 'integer') {
      field.options = {
        pattern: /^\d+$/, 
        errorText: 'Введите целое число'
      }
    }

    if (prop.type === 'directory_entry') {
      const dir = this.dirs.find(d => d.name === prop.value_directory);
      field.options = {
        values: dir.values,
        required: prop.required
      }
    }

    return field;
  }

  startFormLoading() {
    this.formOptions.loading = true;
    m.redraw();
  }

  stopFormLoading() {
    this.formOptions.loading = false;
    m.redraw();
  }

  setError(err) {
    this.status.error = `Ошибка: ${err.message}`;
  }

  setProgress(n) {
    this.progressOptions.progress = n;
    m.redraw();
  }

  async getSearch(options) {
    let res = null;
    try {
      res = await StaffModel.search(options)
    } catch (err) {
      this.setError(err);
    }
    return res;
  }

  async loadEmployee(uid) {
    let res = null;
    try {
      res = await StaffModel.load(uid);
    } catch (err) {
      this.setError(err);
    }
    return res;
  }

  async saveEmployee(uid, formData) {
    let res = { 
      employee: null, 
      error: null
    };
    try {
      const employee = await this.loadEmployee(uid);
      res.employee = employee;
      this.updateEmployeeByFormData(employee, formData);
      await employee.save();
    } catch (err) {
      res.error = err;
    }
    return res;
  }

  async saveEmployees(uids, formData) {
    let i = 0;
    for (let uid of uids) {
      i++;
      let saveResult = await this.saveEmployee(uid, formData);
      this.progressOptions.progress = Math.round(i * 100 / uids.length);
      this.progressOptions.info = {
        uid: genUuid(),
        url: `/#!/employee/${saveResult.employee.uuid}`,
        text: (saveResult.error) ? `Ошибка сохранения: ${saveResult.error}` : `Данные сотрудника [${saveResult.employee.full_name}] сохранены`,
        isError: saveResult.error != null
      };
      m.redraw();
    }
  }

  async loadDirs() {
    let res = null;
    try {
      res = await DirectoryModel.loadAll();
    } catch (err) {
      this.setError(err);
    }
    return res;
  }

  async loadProps() {
    let res = null;
    try {
      res = await StaffPropertyModel.loadAll();
    } catch (err) {
      this.setError(err);
    }
    return res;
  }

  async loadAccessProfiles() {
    let res = null;
    try {
      res = await AccessProfileModel.loadAll();
    } catch (err) {
      this.setError(err);
    }
    return res;
  }

  async oncreate() {
    m.mount(document.getElementById('staff_mass_editor_status'), this.status);

    this.staffList = m.route.param('staff_list');
    this.search = m.route.param('search');

    this.dirs = await this.loadDirs();
    this.accessProfiles = await this.loadAccessProfiles();

    this.props = await this.loadProps();
    this.formOptions.fields = this.props
      .filter(prop => this.unnecessaryFields.indexOf(prop.name) === -1)
      .map(prop => this.getFieldByProperty(prop));

    this.formOptions.fields.push(new Field('access_profile', 'Профиль доступа', 'select', { 
      objects: this.accessProfiles,  
      titleField: 'name',
      keyField: 'uuid',
      emptyValue: ''
    }));

    this.updateFormDataByEmployee(this.formOptions.formData, null);

    if (this.staffList) {
      if (this.staffList.length === 1) {
        const employeeUid = this.staffList[0];
        this.singleMode = true;
        this.employee = await this.loadEmployee(employeeUid);
        this.formOptions.title += ` сотрудника (${this.employee.full_name})`;
        this.updateFormDataByEmployee(this.formOptions.formData, this.employee);
        this.stopFormLoading();
      } else {
        this.formOptions.title += ` (Выбрано сотрудников: ${this.staffList.length})`;
        this.stopFormLoading();
      }
    } else {
      if (this.search) {
        let options = {
          surname: this.search.surname,
          name: this.search.name,
          cursor: 0,
          filter: this.search.filter 
        };

        this.searchResult = await this.getSearch(options);
        while (this.searchResult.cursor > 0) {
          let staffList = this.searchResult.staff.map(c => c.uuid);
          this.searchStaffList.push(...staffList);
          options.cursor = this.searchResult.cursor;
          this.searchResult = await this.getSearch(options);
        }
        let staffList = this.searchResult.staff.map(c => c.uuid);
        this.searchStaffList.push(...staffList);

        this.formOptions.title += ` (Найдено сотрудников: ${this.searchStaffList.length})`;
        this.stopFormLoading();
      } else {
        this.formOptions.error = 'Ошибка: не выбран ни один из сотрудников!';
        m.redraw();
      }
    }
  }

  async onSubmit() {
    this.status.clear();

    if (this.staffList) {
      if (this.singleMode && this.employee) {
        this.setProgress(0);

        this.progressOptions.info = {
          uid: genUuid(),
          text: `Сохранение данных сотрудника [${this.employee.full_name}]...`,
          isError: false
        };
        this.setProgress(50);

        let saveResult = await this.saveEmployee(this.employee.uuid, this.formOptions.formData);

        this.progressOptions.info = {
          uid: genUuid(),
          url: `/#!/employee/${saveResult.employee.uuid}`,
          text: (saveResult.error) ? `Ошибка сохранения: ${saveResult.error}` : `Данные сотрудника [${saveResult.employee.full_name}] сохранены`,
          isError: saveResult.error != null
        };
        this.setProgress(100);
      } else {
        await this.saveEmployees(this.staffList, this.formOptions.formData);
      }
    } else {
      if (this.search && this.searchStaffList) {
        await this.saveEmployees(this.searchStaffList, this.formOptions.formData);
      }
    }
  }

  getProgressBar() {
    let progress = this.progressOptions.progress;

    return (progress > 0) ?
      m('.row.mt-2', { 
        //style: (progress===0)?'display:none':'opacity:'+((progress>=100)?'0':'1'), 
        //class: (progress>=100)?'op-1-3':''
        },
        m('.col-12.col-lg-6', [
          m('.card.shadow', [
            m('.card-header', m('h5', this.progressOptions.title)),
            m('.card-body', [
              m(ProgressBarControl, {
                progressOptions: this.progressOptions
              })
            ])
          ])
        ])
      ): null;
  }

  view() {
    return m('#staff_mass_editor', [
      m('#staff_mass_editor_status'),
      m('.row', [
        m('.col-12.col-lg-6', [
          m(Form, {
            formOptions: this.formOptions,
            onsubmit: () => this.onSubmit()
          })
        ])
      ]),
      this.getProgressBar()
    ])
  }
}
