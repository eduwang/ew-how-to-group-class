import './styles.css';
import { auth, db } from './firebaseConfig.js';
import { 
  signInWithPopup,
  GoogleAuthProvider,
  onAuthStateChanged,
  signOut 
} from 'firebase/auth';
import Swal from 'sweetalert2';
import { 
  doc, 
  getDoc, 
  setDoc, 
  updateDoc,
  collection,
  getDocs
} from 'firebase/firestore';

// 관리자 UID 목록 (쉼표로 구분)
const ADMIN_UIDS = (import.meta.env.VITE_ADMIN_UID || 'IBICgzSPb6XptxwioX0ZL5Nijzx1')
  .split(',')
  .map(uid => uid.trim())
  .filter(uid => uid.length > 0);

let currentUser = null;
let currentUserData = null;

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

// 인증 상태 확인
onAuthStateChanged(auth, async (user) => {
  if (user) {
    currentUser = user;
    currentUserData = await loadUserData();
    
    // 관리자인 경우 식별코드 입력 건너뛰기
    if (await isAdminUser(user)) {
      await loadGroups();
      return;
    }
    
    // 학생 코드가 연결되어 있지 않으면 입력 화면 표시
    // studentCode가 null, undefined, 빈 문자열이거나 필드가 없는 경우
    if (!currentUserData || !currentUserData.studentCode) {
      await showStudentCodeInput();
    } else {
      await loadGroups();
    }
  } else {
    // 로그인 안 했어도 조 편성 결과는 볼 수 있음
    await loadGroups();
  }
});

// 로그인 폼 표시
function showLoginForm() {
  document.querySelector('#app').innerHTML = `
    <div class="login-container">
      <h1>수업 프로젝트 관리</h1>
      <div class="login-card">
        <h2>로그인</h2>
        <p>Google 계정으로 로그인하세요</p>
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

  document.querySelector('#googleLoginBtn').addEventListener('click', handleGoogleLogin);
}

// 구글 로그인 처리
async function handleGoogleLogin() {
  try {
    const provider = new GoogleAuthProvider();
    const userCredential = await signInWithPopup(auth, provider);
    const user = userCredential.user;

    // 사용자 정보를 Firestore에 저장
    const userRef = doc(db, 'users', user.uid);
    const userSnap = await getDoc(userRef);

    if (!userSnap.exists()) {
      // 새 사용자 등록
      await setDoc(userRef, {
        name: user.displayName || user.email?.split('@')[0] || '사용자',
        email: user.email || '',
        uid: user.uid,
        photoURL: user.photoURL || '',
        projectTopic: '',
        progress: '',
        projectUrl: '',
        groupId: null,
        studentCode: null,
        createdAt: new Date().toISOString()
      });
    } else {
      // 기존 사용자면 정보 업데이트 (이름, 이메일, 프로필 사진)
      await updateDoc(userRef, {
        name: user.displayName || userSnap.data().name,
        email: user.email || userSnap.data().email,
        photoURL: user.photoURL || userSnap.data().photoURL,
        lastLoginAt: new Date().toISOString()
      });
    }
    
    // 로그인 후 사용자 데이터 다시 로드
    currentUserData = await loadUserData();
    
    // 관리자인 경우 식별코드 입력 건너뛰기
    if (await isAdminUser(user)) {
      await loadGroups();
      return;
    }
    
    // 학생 코드가 연결되어 있지 않으면 입력 화면 표시
    // studentCode가 null, undefined, 빈 문자열이거나 필드가 없는 경우
    if (!currentUserData || !currentUserData.studentCode) {
      await showStudentCodeInput();
    } else {
      await loadGroups();
    }
  } catch (error) {
    console.error('로그인 오류:', error);
    if (error.code === 'auth/popup-closed-by-user') {
      return;
    }
    Swal.fire({
      icon: 'error',
      title: '로그인 오류',
      text: error.message
    });
  }
}

// 사용자 데이터 불러오기
async function loadUserData() {
  if (!currentUser) return null;

  const userRef = doc(db, 'users', currentUser.uid);
  const userSnap = await getDoc(userRef);
  
  if (userSnap.exists()) {
    return userSnap.data();
  }
  return null;
}

// 학생 식별 코드 입력 화면 표시
async function showStudentCodeInput() {
  document.querySelector('#app').innerHTML = `
    <div class="code-input-container">
      <div class="code-input-card">
        <h1>학생 식별 코드 입력</h1>
        <p>관리자가 발급한 5자리 식별 코드를 입력하세요</p>
        <input 
          type="text" 
          id="studentCodeInput" 
          placeholder="예: ABCDE"
          maxlength="5"
          class="code-input"
        />
        <div class="button-group">
          <button id="submitCodeBtn" class="primary-btn">확인</button>
        </div>
      </div>
    </div>
  `;

  document.querySelector('#studentCodeInput').addEventListener('input', (e) => {
    // 숫자 코드(12345)는 그대로 두고, 알파벳만 대문자로 변환
    const value = e.target.value;
    if (/^\d+$/.test(value)) {
      // 숫자만 입력된 경우 그대로 유지
      e.target.value = value;
    } else {
      // 알파벳이 포함된 경우 대문자로 변환하고 알파벳만 허용
      e.target.value = value.toUpperCase().replace(/[^A-Z]/g, '');
    }
  });

  document.querySelector('#studentCodeInput').addEventListener('keypress', (e) => {
    if (e.key === 'Enter') {
      handleStudentCodeSubmit();
    }
  });

  document.querySelector('#submitCodeBtn').addEventListener('click', handleStudentCodeSubmit);
}

// 학생 식별 코드 제출 처리
async function handleStudentCodeSubmit() {
  const code = document.querySelector('#studentCodeInput').value.trim();

  // 관리자 코드 "12345" 확인
  if (code === '12345') {
    try {
      const userRef = doc(db, 'users', currentUser.uid);
      const userSnap = await getDoc(userRef);
      
      const userData = {
        isAdmin: true,
        name: currentUser.displayName || currentUser.email?.split('@')[0] || '사용자',
        email: currentUser.email || '',
        uid: currentUser.uid,
        photoURL: currentUser.photoURL || '',
        updatedAt: new Date().toISOString()
      };
      
      if (userSnap.exists()) {
        // 기존 사용자 정보 업데이트
        await updateDoc(userRef, userData);
      } else {
        // 새 사용자 문서 생성
        userData.createdAt = new Date().toISOString();
        await setDoc(userRef, userData);
      }

      Swal.fire({
        icon: 'success',
        title: '관리자 계정 설정 완료',
        text: '관리자 권한이 부여되었습니다!'
      });
      
      // 사용자 데이터 다시 로드
      currentUserData = await loadUserData();
      await loadGroups();
      return;
    } catch (error) {
      console.error('관리자 설정 오류:', error);
      Swal.fire({
        icon: 'error',
        title: '설정 오류',
        text: '관리자 권한 설정 중 오류가 발생했습니다: ' + error.message
      });
      return;
    }
  }

  // 일반 학생 코드 처리
  const codeUpper = code.toUpperCase();

  if (!codeUpper || codeUpper.length !== 5) {
    Swal.fire({
      icon: 'warning',
      title: '입력 오류',
      text: '5자리 식별 코드를 입력해주세요.'
    });
    return;
  }

  try {
    // students 컬렉션에서 코드 찾기
    const studentRef = doc(db, 'students', codeUpper);
    const studentSnap = await getDoc(studentRef);

    if (!studentSnap.exists()) {
      Swal.fire({
        icon: 'error',
        title: '코드 오류',
        text: '올바른 식별 코드를 입력해주세요.'
      });
      return;
    }

    const studentData = studentSnap.data();

    // 이미 다른 사용자에게 연결되어 있는지 확인
    if (studentData.linkedUserId && studentData.linkedUserId !== currentUser.uid) {
      Swal.fire({
        icon: 'warning',
        title: '연결 오류',
        text: '이 식별 코드는 이미 다른 계정에 연결되어 있습니다.'
      });
      return;
    }

    // 사용자 정보 업데이트 또는 생성 (학생 정보와 연결)
    const userRef = doc(db, 'users', currentUser.uid);
    const userSnap = await getDoc(userRef);
    
    const userData = {
      studentCode: codeUpper,
      name: studentData.name || currentUser.displayName || currentUser.email?.split('@')[0] || '사용자',
      email: currentUser.email || '',
      uid: currentUser.uid,
      photoURL: currentUser.photoURL || '',
      projectTopic: studentData.projectTopic || '',
      progress: studentData.progress || '',
      projectUrl: studentData.projectUrl || '',
      groupId: null,
      updatedAt: new Date().toISOString()
    };
    
    if (userSnap.exists()) {
      // 기존 사용자 정보 업데이트
      await updateDoc(userRef, userData);
    } else {
      // 새 사용자 문서 생성
      userData.createdAt = new Date().toISOString();
      await setDoc(userRef, userData);
    }

    // 학생 정보에 사용자 ID 연결
    await updateDoc(studentRef, {
      linkedUserId: currentUser.uid,
      linkedAt: new Date().toISOString()
    });

    Swal.fire({
      icon: 'success',
      title: '연결 완료',
      text: '식별 코드가 연결되었습니다!'
    });
    
    // 사용자 데이터 다시 로드
    currentUserData = await loadUserData();
    await loadGroups();
  } catch (error) {
    console.error('코드 연결 오류:', error);
    Swal.fire({
      icon: 'error',
      title: '연결 오류',
      text: '코드 연결 중 오류가 발생했습니다: ' + error.message
    });
  }
}

// 조 편성 결과 표시
async function loadGroups() {
  try {
    // 조 설정 불러오기
    let numGroups = 4;
    try {
      const settingsRef = doc(db, 'settings', 'groupSettings');
      const settingsSnap = await getDoc(settingsRef);
      if (settingsSnap.exists()) {
        numGroups = settingsSnap.data().numGroups || 4;
      }
    } catch (error) {
      console.error('설정 로드 오류:', error);
    }
    
    // 조 정보 불러오기
    const groupInfo = {};
    try {
      const groupsRef = collection(db, 'groups');
      const groupsSnap = await getDocs(groupsRef);
      groupsSnap.forEach((doc) => {
        groupInfo[doc.id] = doc.data();
      });
    } catch (error) {
      console.error('조 정보 로드 오류:', error);
    }
    
    // students 컬렉션에서 학생 정보 불러오기
    const studentsRef = collection(db, 'students');
    const studentsSnapshot = await getDocs(studentsRef);

    // users 컬렉션도 불러와서 연결된 사용자 정보 가져오기
    const usersRef = collection(db, 'users');
    const usersSnapshot = await getDocs(usersRef);
    const usersMap = {};
    usersSnapshot.forEach((doc) => {
      usersMap[doc.id] = doc.data();
    });

    const groups = {};
    
    studentsSnapshot.forEach((doc) => {
      const studentData = doc.data();
      const groupId = studentData.groupId || '미배정';
      
      if (!groups[groupId]) {
        groups[groupId] = [];
      }
      
      // 연결된 사용자 정보가 있으면 함께 표시
      const linkedUser = studentData.linkedUserId ? usersMap[studentData.linkedUserId] : null;
      
      groups[groupId].push({
        id: doc.id, // student code
        code: doc.id,
        name: studentData.name || '',
        projectTopic: studentData.projectTopic || '',
        progress: studentData.progress || '',
        projectUrl: studentData.projectUrl || '',
        groupId: studentData.groupId || null,
        linkedUserId: studentData.linkedUserId || null,
        // 연결된 사용자 정보
        email: linkedUser?.email || '',
        photoURL: linkedUser?.photoURL || ''
      });
    });

    // 모든 조 생성 (인원이 없어도)
    for (let i = 1; i <= numGroups; i++) {
      const groupId = `조 ${i}`;
      if (!groups[groupId]) {
        groups[groupId] = [];
      }
    }

    // 각 그룹 내에서 이름순으로 정렬
    Object.keys(groups).forEach(groupId => {
      groups[groupId].sort((a, b) => {
        return (a.name || '').localeCompare(b.name || '', 'ko');
      });
    });

    displayGroups(groups, groupInfo, numGroups);
  } catch (error) {
    console.error('데이터 로드 오류:', error);
    document.querySelector('#app').innerHTML = `
      <div class="error-container">
        <h1>오류가 발생했습니다</h1>
        <p>${error.message}</p>
      </div>
    `;
  }
}

async function displayGroups(groups, groupInfo, numGroups) {
  // 조 1부터 조 N까지 정렬 (미배정은 마지막)
  const groupKeys = [];
  for (let i = 1; i <= numGroups; i++) {
    const groupId = `조 ${i}`;
    if (groups[groupId]) {
      groupKeys.push(groupId);
    }
  }
  
  // 미배정이 있으면 추가
  if (groups['미배정'] && groups['미배정'].length > 0) {
    groupKeys.push('미배정');
  }

  const isLoggedIn = !!currentUser;
  const isAdmin = isLoggedIn && await isAdminUser(currentUser);
  
  let html = `
    <div class="main-header">
      <div class="header-title-section">
        <div class="course-name">융합교육을 위한 기초프로그래밍(2025-2)</div>
        <h1>기말과제 현황 대시보드</h1>
        <div class="dashboard-description">
          <ul>
            <li>Google ID로 로그인 시 부여받은 식별코드 입력</li>
            <li>'내 프로젝트 정보 업데이트'를 통해 내 주제 및 작업 현황 업데이트 가능</li>
          </ul>
        </div>
      </div>
      <div class="header-buttons">
        ${isLoggedIn ? `
          <button id="updateProjectBtn" class="header-btn">내 프로젝트 정보 업데이트</button>
          <button id="logoutBtn" class="header-btn logout-btn">로그아웃</button>
        ` : `
          <button id="loginBtn" class="header-btn">로그인</button>
        `}
      </div>
    </div>
    <div class="viewer-container">
      <div class="groups-grid">
  `;

  groupKeys.forEach(groupId => {
    const info = groupInfo[groupId] || {};
    const isUnassigned = groupId === '미배정';
    const titleDisplay = info.title ? ` (${info.title})` : '';
    
    html += `
      <div class="group-card">
        <h2>${groupId}${titleDisplay}</h2>
        ${!isUnassigned && info.description ? `
        <div class="group-info-display-viewer">
          <div class="group-info-desc">${info.description}</div>
        </div>
        ` : ''}
        <div class="members-list">
    `;

    if (groups[groupId] && groups[groupId].length > 0) {
      groups[groupId].forEach(user => {
        html += `
          <div class="member-item" data-user-id="${user.id}">
            <span class="member-name">${user.name || '이름 없음'}</span>
          </div>
        `;
      });
    } else if (!isUnassigned) {
      html += `<div class="empty-group">아직 배정된 인원이 없습니다</div>`;
    }

    html += `
        </div>
      </div>
    `;
  });

  html += `
      </div>
    </div>
    <div id="userModal" class="modal">
      <div class="modal-content">
        <span class="close">&times;</span>
        <div id="modalBody"></div>
      </div>
    </div>
    <div id="projectModal" class="modal">
      <div class="modal-content project-modal-content">
        <span class="close">&times;</span>
        <div id="projectModalBody"></div>
      </div>
    </div>
  `;

  document.querySelector('#app').innerHTML = html;

  // 헤더 버튼 이벤트
  const updateProjectBtn = document.querySelector('#updateProjectBtn');
  const logoutBtn = document.querySelector('#logoutBtn');
  const loginBtn = document.querySelector('#loginBtn');
  
  if (updateProjectBtn) {
    updateProjectBtn.addEventListener('click', showProjectUpdateModal);
  }
  if (logoutBtn) {
    logoutBtn.addEventListener('click', handleLogout);
  }
  if (loginBtn) {
    loginBtn.addEventListener('click', async () => {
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

  // 사용자 상세 정보 모달 이벤트
  setupUserModal();
  
  // 사용자 이름 클릭 이벤트
  document.querySelectorAll('.member-item').forEach(item => {
    item.addEventListener('click', async () => {
      const userId = item.getAttribute('data-user-id');
      await showUserDetails(userId);
    });
  });
}

// 사용자 상세 정보 모달 설정
function setupUserModal() {
  const modal = document.querySelector('#userModal');
  const closeBtn = modal.querySelector('.close');
  
  closeBtn.addEventListener('click', () => {
    modal.style.display = 'none';
  });

  window.addEventListener('click', (e) => {
    if (e.target === modal) {
      modal.style.display = 'none';
    }
  });
}

// 프로젝트 정보 업데이트 모달 표시
async function showProjectUpdateModal() {
  if (!currentUserData) {
    currentUserData = await loadUserData();
  }

  const modal = document.querySelector('#projectModal');
  const modalBody = document.querySelector('#projectModalBody');
  
  modalBody.innerHTML = `
    <h2>프로젝트 정보 업데이트</h2>
    <div class="project-form">
      <div class="form-section">
        <label for="modalProjectTopic">프로젝트 주제</label>
        <input 
          type="text" 
          id="modalProjectTopic" 
          placeholder="프로젝트 주제를 입력하세요"
          value="${currentUserData?.projectTopic || ''}"
        />
      </div>

      <div class="form-section">
        <label for="modalProgress">진행 상황</label>
        <textarea 
          id="modalProgress" 
          rows="5"
          placeholder="프로젝트 진행 상황을 입력하세요"
        >${currentUserData?.progress || ''}</textarea>
      </div>

      <div class="form-section">
        <label for="modalProjectUrl">제작한 URL</label>
        <input 
          type="url" 
          id="modalProjectUrl" 
          placeholder="https://example.com"
          value="${currentUserData?.projectUrl || ''}"
        />
      </div>

      <div class="button-group">
        <button id="modalSaveBtn" class="save-btn">저장하기</button>
        <button id="modalCancelBtn" class="cancel-btn">취소</button>
      </div>
    </div>
  `;

  modal.style.display = 'block';

  // 모달 닫기 이벤트
  const closeBtn = modal.querySelector('.close');
  closeBtn.onclick = () => {
    modal.style.display = 'none';
  };

  const cancelBtn = document.querySelector('#modalCancelBtn');
  cancelBtn.onclick = () => {
    modal.style.display = 'none';
  };

  // 저장 버튼 이벤트
  const saveBtn = document.querySelector('#modalSaveBtn');
  saveBtn.onclick = async () => {
    await handleProjectSave();
  };
}

// 프로젝트 정보 저장
async function handleProjectSave() {
  if (!currentUser) return;

  const projectTopic = document.querySelector('#modalProjectTopic').value.trim();
  const progress = document.querySelector('#modalProgress').value.trim();
  const projectUrl = document.querySelector('#modalProjectUrl').value.trim();

  try {
    // 1. students 컬렉션 업데이트 시도
    if (currentUserData.studentCode) {
      console.log('Attempting to update students collection...'); // 로그 추가
      const studentRef = doc(db, 'students', currentUserData.studentCode);
      await updateDoc(studentRef, {
        projectTopic,
        progress,
        projectUrl,
        updatedAt: new Date().toISOString()
      });
      console.log('Successfully updated students collection!'); // 로그 추가
    }

    // 2. users 컬렉션 업데이트 시도
    console.log('Attempting to update users collection...'); // 로그 추가
    const userRef = doc(db, 'users', currentUser.uid);
    await updateDoc(userRef, {
      projectTopic,
      progress,
      projectUrl,
      updatedAt: new Date().toISOString()
    });
    console.log('Successfully updated users collection!'); // 로그 추가

    // 사용자 데이터 업데이트
    currentUserData = await loadUserData();
    
    Swal.fire({
      icon: 'success',
      title: '저장 완료',
      text: '정보가 저장되었습니다!'
    });
    
    // 모달 닫기
    document.querySelector('#projectModal').style.display = 'none';
    
    // 조 편성 결과 다시 로드
    await loadGroups();
  } catch (error) {
    console.error('저장 오류:', error);
    Swal.fire({
      icon: 'error',
      title: '저장 오류',
      text: '저장 중 오류가 발생했습니다: ' + error.message
    });
  }
}

// 사용자 상세 정보 표시
async function showUserDetails(userId) {
  try {
    // userId는 student code
    const studentRef = doc(db, 'students', userId);
    const studentSnap = await getDoc(studentRef);

    if (studentSnap.exists()) {
      const studentData = studentSnap.data();
      
      // 연결된 사용자 정보도 가져오기
      let linkedUserData = null;
      if (studentData.linkedUserId) {
        const userRef = doc(db, 'users', studentData.linkedUserId);
        const userSnap = await getDoc(userRef);
        if (userSnap.exists()) {
          linkedUserData = userSnap.data();
        }
      }
      
      const userData = {
        ...studentData,
        email: linkedUserData?.email || '',
        photoURL: linkedUserData?.photoURL || ''
      };
      
      document.querySelector('#modalBody').innerHTML = `
        <h2>${userData.name || '이름 없음'}</h2>
        <div class="user-details">
          <div class="detail-item">
            <strong>프로젝트 주제:</strong>
            <p>${userData.projectTopic || '입력되지 않음'}</p>
          </div>
          <div class="detail-item">
            <strong>진행 상황:</strong>
            <p>${userData.progress || '입력되지 않음'}</p>
          </div>
          <div class="detail-item">
            <strong>제작한 URL:</strong>
            <p>
              ${userData.projectUrl 
                ? `<a href="${userData.projectUrl}" target="_blank">${userData.projectUrl}</a>` 
                : '입력되지 않음'}
            </p>
          </div>
          <div class="detail-item">
            <strong>소속 조:</strong>
            <p>${userData.groupId || '미배정'}</p>
          </div>
        </div>
      `;

      document.querySelector('#userModal').style.display = 'block';
    }
  } catch (error) {
    console.error('사용자 정보 로드 오류:', error);
    Swal.fire({
      icon: 'error',
      title: '로드 오류',
      text: '사용자 정보를 불러오는 중 오류가 발생했습니다.'
    });
  }
}

// 로그아웃 처리
async function handleLogout() {
  const result = await Swal.fire({
    title: '로그아웃',
    text: '정말 로그아웃하시겠습니까?',
    icon: 'question',
    showCancelButton: true,
    confirmButtonColor: '#dc3545',
    cancelButtonColor: '#6c757d',
    confirmButtonText: '로그아웃',
    cancelButtonText: '취소'
  });

  if (result.isConfirmed) {
    try {
      await signOut(auth);
      // 상태 초기화
      currentUser = null;
      currentUserData = null;
      // 로그아웃 후 onAuthStateChanged가 자동으로 트리거되어 화면이 업데이트됨
      Swal.fire({
        icon: 'success',
        title: '로그아웃 완료',
        text: '로그아웃되었습니다.',
        timer: 1500,
        showConfirmButton: false
      });
    } catch (error) {
      console.error('로그아웃 오류:', error);
      Swal.fire({
        icon: 'error',
        title: '로그아웃 오류',
        text: '로그아웃 중 오류가 발생했습니다: ' + error.message
      });
    }
  }
}
