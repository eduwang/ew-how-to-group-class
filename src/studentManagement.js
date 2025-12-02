import './styles.css';
import { auth, db } from './firebaseConfig.js';
import { collection, getDocs, doc, setDoc, deleteDoc, getDoc, updateDoc } from 'firebase/firestore';
import { onAuthStateChanged, signInWithPopup, GoogleAuthProvider } from 'firebase/auth';
import Swal from 'sweetalert2';

// 관리자 UID 목록 (쉼표로 구분)
const ADMIN_UIDS = (import.meta.env.VITE_ADMIN_UID || 'IBICgzSPb6XptxwioX0ZL5Nijzx1')
  .split(',')
  .map(uid => uid.trim())
  .filter(uid => uid.length > 0);

let allStudents = [];

// 관리자 권한 확인 함수 (UID 목록 또는 isAdmin 필드 확인)
async function isAdminUser(user) {
  if (!user) return false;
  
  // UID 목록에 있는지 확인
  if (ADMIN_UIDS.includes(user.uid)) {
    return true;
  }
  
  // Firestore에서 isAdmin 필드 확인
  try {
    const userRef = doc(db, 'users', user.uid);
    const userSnap = await getDoc(userRef);
    if (userSnap.exists()) {
      const userData = userSnap.data();
      return userData.isAdmin === true;
    }
  } catch (error) {
    console.error('관리자 권한 확인 오류:', error);
  }
  
  return false;
}

// 관리자 권한 체크
function checkAdminAccess() {
  return new Promise((resolve) => {
    onAuthStateChanged(auth, async (user) => {
      if (!user) {
        // 로그인되지 않은 경우 로그인 화면 표시
        showLoginForm();
        resolve(false);
        return;
      }

      if (!(await isAdminUser(user))) {
        // 관리자가 아닌 경우 접근 거부
        showAccessDenied();
        resolve(false);
        return;
      }

      // 관리자인 경우
      resolve(true);
    });
  });
}

// 로그인 폼 표시
function showLoginForm() {
  document.querySelector('#app').innerHTML = `
    <div class="login-container">
      <h1>관리자 로그인</h1>
      <div class="login-card">
        <h2>로그인 필요</h2>
        <p>관리자 계정으로 로그인하세요</p>
        <button id="googleLoginBtn" class="google-login-btn">
          <svg width="18" height="18" viewBox="0 0 18 18" style="margin-right: 8px;">
            <path fill="#4285F4" d="M17.64 9.2c0-.637-.057-1.251-.164-1.84H9v3.481h4.844c-.209 1.125-.843 2.078-1.796 2.717v2.258h2.908c1.702-1.567 2.684-3.874 2.684-6.615z"/>
            <path fill="#34A853" d="M9 18c2.43 0 4.467-.806 5.965-2.184l-2.908-2.258c-.806.54-1.837.86-3.057.86-2.35 0-4.34-1.587-5.053-3.72H.957v2.332C2.438 15.983 5.482 18 9 18z"/>
            <path fill="#FBBC05" d="M3.947 10.698c-.18-.54-.282-1.117-.282-1.698s.102-1.158.282-1.698V4.97H.957C.348 6.175 0 7.55 0 9s.348 2.825.957 4.03l2.99-2.332z"/>
            <path fill="#EA4335" d="M9 3.58c1.321 0 2.508.454 3.44 1.345l2.582-2.58C13.463.891 11.426 0 9 0 5.482 0 2.438 2.017.957 4.97L3.947 7.302C4.66 5.167 6.65 3.58 9 3.58z"/>
          </svg>
          Google로 로그인
        </button>
      </div>
    </div>
  `;

  document.querySelector('#googleLoginBtn').addEventListener('click', async () => {
    try {
      const provider = new GoogleAuthProvider();
      await signInWithPopup(auth, provider);
      // 로그인 후 자동으로 onAuthStateChanged가 트리거됨
    } catch (error) {
      if (error.code !== 'auth/popup-closed-by-user') {
        Swal.fire({
          icon: 'error',
          title: '로그인 오류',
          text: error.message
        });
      }
    }
  });
}

// 접근 거부 화면
function showAccessDenied() {
  document.querySelector('#app').innerHTML = `
    <div class="error-container">
      <h1>접근 권한이 없습니다</h1>
      <p>이 페이지는 관리자만 접근할 수 있습니다.</p>
      <button id="logoutBtn" class="primary-btn" style="margin-top: 1rem;">로그아웃</button>
    </div>
  `;

  const logoutBtn = document.querySelector('#logoutBtn');
  if (logoutBtn) {
    logoutBtn.addEventListener('click', async () => {
      const { signOut } = await import('firebase/auth');
      await signOut(auth);
      window.location.href = '/';
    });
  }
}

// 개인식별코드 생성 (알파벳 5자리)
function generateStudentCode() {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  let code = '';
  for (let i = 0; i < 5; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return code;
}

// 모든 학생 불러오기
async function loadAllStudents() {
  try {
    const studentsRef = collection(db, 'students');
    const querySnapshot = await getDocs(studentsRef);

    allStudents = [];
    
    // 사용자 정보도 함께 불러오기
    const usersRef = collection(db, 'users');
    const usersSnapshot = await getDocs(usersRef);
    const usersMap = {};
    usersSnapshot.forEach((doc) => {
      const userData = doc.data();
      if (userData.studentCode) {
        usersMap[userData.studentCode] = userData;
      }
    });

    querySnapshot.forEach((doc) => {
      const studentData = doc.data();
      const linkedUser = usersMap[doc.id];
      
      allStudents.push({
        id: doc.id,
        ...studentData,
        linkedUser: linkedUser || null
      });
    });

    // 생성일 기준으로 정렬 (최신순)
    allStudents.sort((a, b) => {
      const dateA = new Date(a.createdAt || 0);
      const dateB = new Date(b.createdAt || 0);
      return dateB - dateA;
    });

    displayStudentManagement();
  } catch (error) {
    console.error('학생 로드 오류:', error);
    document.querySelector('#app').innerHTML = `
      <div class="error-container">
        <h1>오류가 발생했습니다</h1>
        <p>${error.message}</p>
      </div>
    `;
  }
}

function displayStudentManagement() {
  document.querySelector('#app').innerHTML = `
    <div class="student-management-container">
      <div class="management-header">
        <h1>학생 정보 관리</h1>
        <button id="addStudentBtn" class="primary-btn">학생 정보 추가</button>
      </div>

      <div class="students-list">
        <div class="students-table-header">
          <div class="col-name">이름</div>
          <div class="col-code">식별코드</div>
          <div class="col-topic">프로젝트 주제</div>
          <div class="col-status">진행 상황</div>
          <div class="col-url">URL</div>
          <div class="col-linked">연결 상태</div>
          <div class="col-actions">작업</div>
        </div>
        <div id="studentsTableBody"></div>
      </div>
    </div>
    <div id="studentModal" class="modal">
      <div class="modal-content">
        <span class="close">&times;</span>
        <div id="studentModalBody"></div>
      </div>
    </div>
    <footer class="app-footer">
      <p>Made by Hyowon Wang</p>
    </footer>
  `;

  renderStudentsTable();
  
  document.querySelector('#addStudentBtn').addEventListener('click', showAddStudentModal);
}

function renderStudentsTable() {
  const tableBody = document.querySelector('#studentsTableBody');
  
  if (allStudents.length === 0) {
    tableBody.innerHTML = `
      <div class="empty-state">
        등록된 학생이 없습니다. "학생 정보 추가" 버튼을 클릭하여 학생을 추가하세요.
      </div>
    `;
    return;
  }

  let html = '';
  allStudents.forEach(student => {
    const isLinked = student.linkedUser ? '연결됨' : '미연결';
    const linkedClass = student.linkedUser ? 'linked' : 'not-linked';
    const linkedInfo = student.linkedUser ? ` (${student.linkedUser.email || student.linkedUser.name})` : '';
    
    html += `
      <div class="student-row">
        <div class="col-name">${student.name || '-'}</div>
        <div class="col-code">
          <span class="student-code">${student.code}</span>
          <button class="copy-code-btn" data-code="${student.code}" title="코드 복사">📋</button>
        </div>
        <div class="col-topic">${student.projectTopic || '-'}</div>
        <div class="col-status">${student.progress ? (student.progress.length > 30 ? student.progress.substring(0, 30) + '...' : student.progress) : '-'}</div>
        <div class="col-url">${student.projectUrl ? `<a href="${student.projectUrl}" target="_blank">링크</a>` : '-'}</div>
        <div class="col-linked">
          <span class="linked-status ${linkedClass}" title="${linkedInfo}">${isLinked}</span>
        </div>
        <div class="col-actions">
          <button class="edit-btn" data-student-id="${student.id}">수정</button>
          <button class="delete-btn" data-student-id="${student.id}">삭제</button>
        </div>
      </div>
    `;
  });

  tableBody.innerHTML = html;

  // 이벤트 리스너 설정 (이벤트 위임 사용)
  tableBody.addEventListener('click', (e) => {
    // 코드 복사 버튼
    if (e.target.classList.contains('copy-code-btn') || e.target.closest('.copy-code-btn')) {
      const btn = e.target.classList.contains('copy-code-btn') ? e.target : e.target.closest('.copy-code-btn');
      const code = btn.getAttribute('data-code');
      navigator.clipboard.writeText(code).then(() => {
        Swal.fire({
          icon: 'success',
          title: '복사 완료',
          text: `식별코드가 복사되었습니다: ${code}`,
          timer: 2000,
          showConfirmButton: false
        });
      });
      e.stopPropagation();
      return;
    }

    // 수정 버튼
    if (e.target.classList.contains('edit-btn') || e.target.closest('.edit-btn')) {
      const btn = e.target.classList.contains('edit-btn') ? e.target : e.target.closest('.edit-btn');
      const studentId = btn.getAttribute('data-student-id');
      const student = allStudents.find(s => s.id === studentId);
      if (student) {
        showEditStudentModal(student);
      }
      e.stopPropagation();
      return;
    }

    // 삭제 버튼
    if (e.target.classList.contains('delete-btn') || e.target.closest('.delete-btn')) {
      const btn = e.target.classList.contains('delete-btn') ? e.target : e.target.closest('.delete-btn');
      const studentId = btn.getAttribute('data-student-id');
      if (studentId) {
        handleDeleteStudent(studentId);
      }
      e.stopPropagation();
      return;
    }
  });
}

function showAddStudentModal() {
  showStudentModal(null);
}

function showEditStudentModal(student) {
  showStudentModal(student);
}

function showStudentModal(student) {
  const isEdit = !!student;
  const modal = document.querySelector('#studentModal');
  const modalBody = document.querySelector('#studentModalBody');
  
  modalBody.innerHTML = `
    <h2>${isEdit ? '학생 정보 수정' : '학생 정보 추가'}</h2>
    <div class="student-form">
      <div class="form-section">
        <label for="studentName">이름 *</label>
        <input 
          type="text" 
          id="studentName" 
          placeholder="학생 이름을 입력하세요"
          value="${student?.name || ''}"
          required
        />
      </div>

      <div class="form-section">
        <label for="studentTopic">프로젝트 주제</label>
        <input 
          type="text" 
          id="studentTopic" 
          placeholder="프로젝트 주제를 입력하세요"
          value="${student?.projectTopic || ''}"
        />
      </div>

      <div class="form-section">
        <label for="studentProgress">진행 상황</label>
        <textarea 
          id="studentProgress" 
          rows="4"
          placeholder="프로젝트 진행 상황을 입력하세요"
        >${student?.progress || ''}</textarea>
      </div>

      <div class="form-section">
        <label for="studentUrl">제작한 URL</label>
        <input 
          type="url" 
          id="studentUrl" 
          placeholder="https://example.com"
          value="${student?.projectUrl || ''}"
        />
      </div>

      ${isEdit ? `
      <div class="form-section">
        <label>식별코드</label>
        <div class="code-display">
          <span class="student-code-display">${student.code}</span>
          <button class="copy-code-btn" data-code="${student.code}">📋 복사</button>
        </div>
      </div>
      ` : ''}

      <div class="button-group">
        <button id="saveStudentBtn" class="save-btn">${isEdit ? '수정' : '추가'}</button>
        <button id="cancelStudentBtn" class="cancel-btn">취소</button>
      </div>
    </div>
  `;

  modal.style.display = 'block';

  // 모달 닫기 이벤트
  const closeBtn = modal.querySelector('.close');
  const cancelBtn = document.querySelector('#cancelStudentBtn');
  
  const closeModal = () => {
    modal.style.display = 'none';
  };
  
  closeBtn.onclick = closeModal;
  cancelBtn.onclick = closeModal;

  // 코드 복사 버튼
  const copyBtn = modal.querySelector('.copy-code-btn');
  if (copyBtn) {
    copyBtn.addEventListener('click', () => {
      const code = copyBtn.getAttribute('data-code');
      navigator.clipboard.writeText(code).then(() => {
        Swal.fire({
          icon: 'success',
          title: '복사 완료',
          text: `식별코드가 복사되었습니다: ${code}`,
          timer: 2000,
          showConfirmButton: false
        });
      });
    });
  }

  // 저장 버튼 이벤트
  const saveBtn = document.querySelector('#saveStudentBtn');
  saveBtn.onclick = async () => {
    await handleSaveStudent(student?.id);
  };

  // 모달 외부 클릭 시 닫기
  window.addEventListener('click', (e) => {
    if (e.target === modal) {
      closeModal();
    }
  });
}

async function handleSaveStudent(studentId) {
  const name = document.querySelector('#studentName').value.trim();
  const projectTopic = document.querySelector('#studentTopic').value.trim();
  const progress = document.querySelector('#studentProgress').value.trim();
  const projectUrl = document.querySelector('#studentUrl').value.trim();

  if (!name) {
    Swal.fire({
      icon: 'warning',
      title: '입력 오류',
      text: '이름을 입력해주세요.'
    });
    return;
  }

  try {
    if (studentId) {
      // 수정
      const studentRef = doc(db, 'students', studentId);
      await setDoc(studentRef, {
        name,
        projectTopic,
        progress,
        projectUrl,
        updatedAt: new Date().toISOString()
      }, { merge: true });
      
      Swal.fire({
        icon: 'success',
        title: '수정 완료',
        text: '학생 정보가 수정되었습니다!',
        timer: 1500,
        showConfirmButton: false
      });
    } else {
      // 추가
      let code = generateStudentCode();
      // 중복 체크
      let exists = true;
      while (exists) {
        const checkRef = doc(db, 'students', code);
        const checkSnap = await getDoc(checkRef);
        if (!checkSnap.exists()) {
          exists = false;
        } else {
          code = generateStudentCode();
        }
      }

      const studentRef = doc(db, 'students', code);
      await setDoc(studentRef, {
        code,
        name,
        projectTopic,
        progress,
        projectUrl,
        linkedUserId: null,
        createdAt: new Date().toISOString()
      });
      
      Swal.fire({
        icon: 'success',
        title: '추가 완료',
        html: `학생 정보가 추가되었습니다!<br><strong>식별코드: ${code}</strong>`
      });
    }

    document.querySelector('#studentModal').style.display = 'none';
    await loadAllStudents();
  } catch (error) {
    console.error('저장 오류:', error);
    Swal.fire({
      icon: 'error',
      title: '저장 오류',
      text: '저장 중 오류가 발생했습니다: ' + error.message
    });
  }
}

async function handleDeleteStudent(studentId) {
  const student = allStudents.find(s => s.id === studentId);
  
  let confirmText = '정말 이 학생 정보를 삭제하시겠습니까?';
  if (student?.linkedUser) {
    confirmText = '이 학생 정보는 이미 사용자 계정에 연결되어 있습니다.\n삭제하면 연결이 해제됩니다. 정말 삭제하시겠습니까?';
  }

  const result = await Swal.fire({
    title: '삭제 확인',
    text: confirmText,
    icon: 'warning',
    showCancelButton: true,
    confirmButtonColor: '#dc3545',
    cancelButtonColor: '#6c757d',
    confirmButtonText: '삭제',
    cancelButtonText: '취소'
  });

  if (!result.isConfirmed) {
    return;
  }

  try {
    // 연결된 사용자 정보에서 studentCode 제거
    if (student?.linkedUser) {
      const userRef = doc(db, 'users', student.linkedUser.uid);
      await updateDoc(userRef, {
        studentCode: null,
        updatedAt: new Date().toISOString()
      });
    }

    const studentRef = doc(db, 'students', studentId);
    await deleteDoc(studentRef);
    
    Swal.fire({
      icon: 'success',
      title: '삭제 완료',
      text: '학생 정보가 삭제되었습니다!',
      timer: 1500,
      showConfirmButton: false
    });
    await loadAllStudents();
  } catch (error) {
    console.error('삭제 오류:', error);
    Swal.fire({
      icon: 'error',
      title: '삭제 오류',
      text: '삭제 중 오류가 발생했습니다: ' + error.message
    });
  }
}

// 페이지 로드 시 관리자 권한 체크 후 학생 목록 불러오기
checkAdminAccess().then((isAdmin) => {
  if (isAdmin) {
    loadAllStudents();
  }
});

